import { withErrorHandler } from "@/lib/errors";

export const dynamic = "force-dynamic";

// Dev-only: throws on purpose so we can verify the logging pipeline
// (withErrorHandler → log fatal → error_logs → /dev/logs page).

export const GET = withErrorHandler("api.dev.test-error", async () => {
  if (process.env.NODE_ENV === "production") {
    return Response.json({ error: { code: "not_found" } }, { status: 404 });
  }
  throw new Error("Deliberate test error — verifying the logging pipeline");
});
