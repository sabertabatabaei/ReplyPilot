import "server-only";
import { createServiceClient } from "@/lib/supabase/server";

// Central logger. Console in dev; persisted to error_logs for warn+ always,
// or when opts.persist is set (e.g. info-level AI generation metrics).
// Never throws — a logging failure must not break the request.

export type LogLevel = "debug" | "info" | "warn" | "error" | "fatal";

const LEVEL_RANK: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
  fatal: 4,
};

const SENSITIVE_KEY = /token|key|secret|password|authorization|cookie|email|phone/i;
const MAX_STRING = 500;
const MAX_DEPTH = 4;

export function redact(value: unknown, depth = 0): unknown {
  if (value == null) return value;
  if (typeof value === "string") {
    return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}…[truncated]` : value;
  }
  if (typeof value !== "object") return value;
  if (depth >= MAX_DEPTH) return "[max depth]";
  if (Array.isArray(value)) return value.slice(0, 20).map((v) => redact(v, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = SENSITIVE_KEY.test(k) ? "[redacted]" : redact(v, depth + 1);
  }
  return out;
}

export interface LogOptions {
  context?: unknown;
  stack?: string;
  businessId?: string;
  stage?: string;
  /** Force persistence to error_logs regardless of level. */
  persist?: boolean;
}

export async function log(
  level: LogLevel,
  scope: string,
  message: string,
  opts: LogOptions = {},
): Promise<void> {
  const stage = opts.stage ?? "runtime";

  if (process.env.NODE_ENV !== "production") {
    const fn =
      level === "fatal" || level === "error"
        ? console.error
        : level === "warn"
          ? console.warn
          : console.log;
    fn(`[${level}] ${scope}: ${message}`, opts.context ?? "");
  }

  const shouldPersist =
    opts.persist ?? LEVEL_RANK[level] >= LEVEL_RANK.warn;
  if (!shouldPersist) return;

  try {
    const db = createServiceClient();
    const { error } = await db.from("error_logs").insert({
      business_id: opts.businessId ?? null,
      level,
      stage,
      scope,
      message: message.slice(0, 2000),
      stack: opts.stack ? opts.stack.slice(0, 4000) : null,
      context: opts.context != null ? redact(opts.context) : null,
    });
    if (error) console.error("logger: persist failed:", error.message);
  } catch (e) {
    // Logging must never crash the caller.
    console.error("logger: persist threw:", e);
  }
}
