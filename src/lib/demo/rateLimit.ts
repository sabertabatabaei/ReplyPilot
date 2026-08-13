import "server-only";
import { createHash } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/server";

// Three-layer abuse/cost protection for the public demo:
//  1. burst   — in-memory, per-IP, short window (blocks rapid/scripted spam)
//  2. per-IP  — Supabase-backed daily counter (blocks one visitor overusing it)
//  3. global  — Supabase-backed daily counter (hard ceiling on total spend,
//               regardless of how many distinct visitors show up)
// Checked cheapest-first: an already-limited caller never reaches the DB,
// and a per-IP rejection never touches the global counter.
//
// DEGRADED MODE: Supabase's free tier pauses a project after ~a week idle, so
// layers 2-3 can genuinely be unreachable. Failing closed there would show
// visitors a 500 on a portfolio page — so we fail *open* onto much tighter
// in-memory-only ceilings instead (below). That trade is deliberate but it is
// not free: while degraded, the real cost ceiling is weaker and per-instance
// rather than global. It must therefore never be silent — see reportDegraded().

const BURST_LIMIT = Number(process.env.DEMO_BURST_LIMIT ?? 6);
const BURST_WINDOW_MS = Number(process.env.DEMO_BURST_WINDOW_MS ?? 10 * 60_000); // 10 min
const PER_IP_DAILY_LIMIT = Number(process.env.DEMO_PER_IP_DAILY_LIMIT ?? 15);
const GLOBAL_DAILY_LIMIT = Number(process.env.DEMO_GLOBAL_DAILY_LIMIT ?? 150);

// Ceilings that apply only while the DB-backed layers are unreachable.
// Deliberately much tighter than the normal ones: with no durable counter,
// these are the only thing standing between an outage and an unbounded bill.
const DEGRADED_BURST_LIMIT = Number(process.env.DEMO_DEGRADED_BURST_LIMIT ?? 2);
const DEGRADED_GLOBAL_LIMIT = Number(process.env.DEMO_DEGRADED_GLOBAL_LIMIT ?? 30);
const DEGRADED_GLOBAL_WINDOW_MS = 60 * 60_000; // 1 hour

// --- layer 1: in-memory fixed-window burst limiter ---
// Best-effort only: state lives in the process, resets on redeploy, and
// isn't shared across serverless instances. That's fine here — it exists to
// blunt rapid/scripted spam, not to be the cost backstop (layers 2-3 are).
interface Window {
  count: number;
  resetAt: number;
}
const burstBuckets = new Map<string, Window>();

/** Records a hit and returns the caller's count within the current window. */
function hitBurst(key: string): number {
  const now = Date.now();
  const existing = burstBuckets.get(key);
  if (!existing || now >= existing.resetAt) {
    burstBuckets.set(key, { count: 1, resetAt: now + BURST_WINDOW_MS });
    return 1;
  }
  existing.count += 1;
  return existing.count;
}

// Global in-memory ceiling, consulted ONLY in degraded mode. Per-instance, so
// not a true global cap — but it bounds a single instance's spend during an
// outage, which the burst limiter alone (per-IP) does not.
let degradedGlobal: Window = { count: 0, resetAt: 0 };

function hitDegradedGlobal(): number {
  const now = Date.now();
  if (now >= degradedGlobal.resetAt) {
    degradedGlobal = { count: 1, resetAt: now + DEGRADED_GLOBAL_WINDOW_MS };
    return 1;
  }
  degradedGlobal.count += 1;
  return degradedGlobal.count;
}

if (typeof setInterval !== "undefined") {
  const timer = setInterval(
    () => {
      const now = Date.now();
      for (const [key, w] of burstBuckets) {
        if (now >= w.resetAt) burstBuckets.delete(key);
      }
    },
    5 * 60_000,
  );
  (timer as { unref?: () => void }).unref?.();
}

export function hashIp(ip: string): string {
  return createHash("sha256").update(ip).digest("hex");
}

export type RateLimitReason = "burst" | "per_ip_daily" | "global_daily";

export interface RateLimitCheck {
  ok: boolean;
  reason?: RateLimitReason;
  /**
   * True when the DB-backed layers were unreachable and only the tightened
   * in-memory ceilings applied. Callers should surface this, not swallow it.
   */
  degraded?: boolean;
}

interface IncrementRow {
  count: number;
  allowed: boolean;
}

interface DailyResult {
  allowed: boolean;
  /** The DB was unreachable — this layer did not actually run. */
  degraded: boolean;
}

/**
 * Emits the degraded-mode signal.
 *
 * Deliberately console.error and NOT lib/logger's log(): that persists to the
 * error_logs TABLE, i.e. the very database we've just found unreachable, so it
 * would drop exactly the event we most need to see. Console output is captured
 * by Vercel's runtime logs regardless of NODE_ENV, so it survives the outage.
 * The daily /api/cron/keep-alive ping is the active detector; this is the
 * passive one that fires the moment a real visitor is affected.
 */
function reportDegraded(layer: string, detail: string): void {
  console.error(
    `[DEGRADED] demo.rateLimit: ${layer} unreachable — falling back to in-memory ceilings ` +
      `(burst=${DEGRADED_BURST_LIMIT}, global=${DEGRADED_GLOBAL_LIMIT}/h). Cause: ${detail}`,
  );
}

async function checkDaily(
  db: ReturnType<typeof createServiceClient>,
  scope: "ip" | "global",
  key: string,
  limit: number,
): Promise<DailyResult> {
  try {
    const { data, error } = await db.rpc("demo_rate_limit_increment", {
      p_scope: scope,
      p_key: key,
      p_limit: limit,
    });
    if (error) {
      reportDegraded(`daily counter (${scope})`, error.message);
      return { allowed: true, degraded: true };
    }
    const row = (data as IncrementRow[] | null)?.[0];
    return { allowed: row?.allowed ?? false, degraded: false };
  } catch (e) {
    // Network-level failure (paused project, DNS, timeout) throws rather than
    // returning an error object — same fallback, same signal.
    reportDegraded(
      `daily counter (${scope})`,
      e instanceof Error ? e.message : String(e),
    );
    return { allowed: true, degraded: true };
  }
}

/**
 * Checks all three layers for the given raw client IP (hashed before any
 * DB write or log — never stored or logged raw).
 */
export async function checkDemoRateLimit(ip: string): Promise<RateLimitCheck> {
  const ipHash = hashIp(ip);
  const burstCount = hitBurst(ipHash);

  if (burstCount > BURST_LIMIT) {
    return { ok: false, reason: "burst" };
  }

  const db = createServiceClient();

  const ipDaily = await checkDaily(db, "ip", ipHash, PER_IP_DAILY_LIMIT);
  if (ipDaily.degraded) {
    // The durable counters are gone; enforce the tightened in-memory ceilings
    // against the hit we already recorded above.
    if (burstCount > DEGRADED_BURST_LIMIT) {
      return { ok: false, reason: "burst", degraded: true };
    }
    if (hitDegradedGlobal() > DEGRADED_GLOBAL_LIMIT) {
      return { ok: false, reason: "global_daily", degraded: true };
    }
    return { ok: true, degraded: true };
  }
  if (!ipDaily.allowed) {
    return { ok: false, reason: "per_ip_daily" };
  }

  const globalDaily = await checkDaily(db, "global", "global", GLOBAL_DAILY_LIMIT);
  if (globalDaily.degraded) {
    if (hitDegradedGlobal() > DEGRADED_GLOBAL_LIMIT) {
      return { ok: false, reason: "global_daily", degraded: true };
    }
    return { ok: true, degraded: true };
  }
  if (!globalDaily.allowed) {
    return { ok: false, reason: "global_daily" };
  }

  return { ok: true };
}
