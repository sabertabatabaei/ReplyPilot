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

const BURST_LIMIT = Number(process.env.DEMO_BURST_LIMIT ?? 6);
const BURST_WINDOW_MS = Number(process.env.DEMO_BURST_WINDOW_MS ?? 10 * 60_000); // 10 min
const PER_IP_DAILY_LIMIT = Number(process.env.DEMO_PER_IP_DAILY_LIMIT ?? 15);
const GLOBAL_DAILY_LIMIT = Number(process.env.DEMO_GLOBAL_DAILY_LIMIT ?? 150);

// --- layer 1: in-memory fixed-window burst limiter ---
// Best-effort only: state lives in the process, resets on redeploy, and
// isn't shared across serverless instances. That's fine here — it exists to
// blunt rapid/scripted spam, not to be the cost backstop (layers 2-3 are).
interface Window {
  count: number;
  resetAt: number;
}
const burstBuckets = new Map<string, Window>();

function checkBurst(key: string): boolean {
  const now = Date.now();
  const existing = burstBuckets.get(key);
  if (!existing || now >= existing.resetAt) {
    burstBuckets.set(key, { count: 1, resetAt: now + BURST_WINDOW_MS });
    return true;
  }
  existing.count += 1;
  return existing.count <= BURST_LIMIT;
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
}

interface IncrementRow {
  count: number;
  allowed: boolean;
}

async function checkDaily(
  db: ReturnType<typeof createServiceClient>,
  scope: "ip" | "global",
  key: string,
  limit: number,
): Promise<boolean> {
  const { data, error } = await db.rpc("demo_rate_limit_increment", {
    p_scope: scope,
    p_key: key,
    p_limit: limit,
  });
  if (error) {
    throw new Error(`demo_rate_limit_increment(${scope}): ${error.message}`);
  }
  const row = (data as IncrementRow[] | null)?.[0];
  return row?.allowed ?? false;
}

/**
 * Checks all three layers for the given raw client IP (hashed before any
 * DB write or log — never stored or logged raw).
 */
export async function checkDemoRateLimit(ip: string): Promise<RateLimitCheck> {
  const ipHash = hashIp(ip);

  if (!checkBurst(ipHash)) {
    return { ok: false, reason: "burst" };
  }

  const db = createServiceClient();

  const ipAllowed = await checkDaily(db, "ip", ipHash, PER_IP_DAILY_LIMIT);
  if (!ipAllowed) {
    return { ok: false, reason: "per_ip_daily" };
  }

  const globalAllowed = await checkDaily(db, "global", "global", GLOBAL_DAILY_LIMIT);
  if (!globalAllowed) {
    return { ok: false, reason: "global_daily" };
  }

  return { ok: true };
}
