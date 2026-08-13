import { AppError, withErrorHandler } from "@/lib/errors";
import { createServiceClient } from "@/lib/supabase/server";
import { log } from "@/lib/logger";

// Supabase's free tier pauses a project after ~a week without traffic. That
// once took the public demo down silently (BUGLOG #8): the demo's rate-limit
// counters live in that database, so every "Generate" returned a 500.
//
// This route is the fix and the detector at once. Vercel Cron calls it daily
// (see vercel.json); the query is a trivial head-count, enough to count as
// traffic and keep the project awake. If the ping FAILS the route answers 503
// on purpose, so the run shows up as failed in Vercel's cron dashboard rather
// than passing quietly — the whole point is that an outage is never silent.
//
// Vercel Cron sends `Authorization: Bearer $CRON_SECRET` automatically when
// that env var is set, so the same check also keeps the route non-public.

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export const GET = withErrorHandler("api.cron.keepAlive", async (req) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    throw new AppError("unauthorized", "Missing or invalid cron credentials", 401);
  }

  const startedAt = Date.now();
  let dbError: string | null = null;

  try {
    const db = createServiceClient();
    const { error } = await db
      .from("businesses")
      .select("id", { count: "exact", head: true });
    dbError = error?.message ?? null;
  } catch (e) {
    dbError = e instanceof Error ? e.message : String(e);
  }

  const latencyMs = Date.now() - startedAt;

  if (dbError) {
    // console.error, not just log(): log() persists to error_logs in the very
    // database we just failed to reach, so it cannot report this. Console
    // output lands in Vercel's runtime logs and survives the outage.
    console.error(`[cron.keepAlive] DB ping failed after ${latencyMs}ms: ${dbError}`);
    throw new AppError("db_unreachable", "Database ping failed", 503);
  }

  await log("info", "cron.keepAlive", "db ping ok", {
    persist: true,
    stage: "cron",
    context: { latencyMs },
  });

  return Response.json({ status: "ok", latencyMs });
});
