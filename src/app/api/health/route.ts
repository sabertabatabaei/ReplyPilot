import { withErrorHandler } from "@/lib/errors";
import { createServiceClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// Public: minimal, leaks nothing. With `x-health-secret: $CRON_SECRET`:
// full db/ai/env detail. The AI check is key-format only — never a paid call.

const REQUIRED_ENV = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "TOKEN_ENCRYPTION_KEY",
  "CRON_SECRET",
] as const;

export const GET = withErrorHandler("api.health", async (req) => {
  const version =
    process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "dev";

  const secret = process.env.CRON_SECRET;
  const authorized =
    !!secret && req.headers.get("x-health-secret") === secret;

  if (!authorized) {
    return Response.json({ status: "ok", version });
  }

  let db: "ok" | "fail" = "fail";
  try {
    const supabase = createServiceClient();
    const { error } = await supabase
      .from("businesses")
      .select("id", { count: "exact", head: true });
    db = error ? "fail" : "ok";
  } catch {
    db = "fail";
  }

  const aiKey = process.env.ANTHROPIC_API_KEY ?? "";
  const ai: "ok" | "fail" = aiKey.startsWith("sk-ant-") ? "ok" : "fail";

  const missingEnv = REQUIRED_ENV.filter((k) => !process.env[k]);

  return Response.json({
    status: db === "ok" ? "ok" : "degraded",
    version,
    db,
    ai,
    env: missingEnv,
  });
});
