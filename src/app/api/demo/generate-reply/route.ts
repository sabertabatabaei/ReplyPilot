import { z } from "zod";
import { AppError, withErrorHandler } from "@/lib/errors";
import { log } from "@/lib/logger";
import {
  DemoGenerationError,
  DEMO_MAX_INPUT_CHARS,
  generateDemoReply,
} from "@/lib/ai/demoReply";
import { checkDemoRateLimit } from "@/lib/demo/rateLimit";
import { DEMO_CHANNELS, DEMO_LANGUAGES, DEMO_TONES } from "@/lib/demo/samples";
import { EMBED_ALLOWED_ORIGINS } from "@/lib/demo/allowedOrigins";

// Public, unauthenticated route — this is the whole point of the demo.
// Protected by: an Origin allowlist (below), input/output caps, and three
// rate-limit layers (burst, per-IP daily, global daily) in
// lib/demo/rateLimit.ts.

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// CORS blocks cross-site JS from *reading* the response, but a POST with a
// "simple" content type (e.g. text/plain) skips the preflight entirely and
// still reaches the server — so another site could silently burn a
// visitor's rate-limit quota (and real Claude cost) via a hidden fetch, even
// though it could never read the reply back. The Origin header can't be
// spoofed by browser JS, so checking it here closes that gap. Non-browser
// callers (curl, server-to-server) send no Origin at all — those are still
// bound by the same rate limits, so letting a missing Origin through is a
// deliberate tradeoff, not a hole.
function isAllowedOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  if (EMBED_ALLOWED_ORIGINS.includes(origin)) return true;
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}

const BodySchema = z.object({
  channel: z.enum(DEMO_CHANNELS),
  tone: z.enum(DEMO_TONES),
  language: z.enum(DEMO_LANGUAGES),
  message: z
    .string()
    .trim()
    .min(1, "Message is required")
    .max(DEMO_MAX_INPUT_CHARS, `Message must be ${DEMO_MAX_INPUT_CHARS} characters or fewer`),
});

const RATE_LIMIT_MESSAGES: Record<string, { en: string; fa: string }> = {
  burst: {
    en: "You're trying this a bit fast — please wait a few minutes and try again.",
    fa: "کمی سریع امتحان می‌کنید — لطفاً چند دقیقه صبر کنید و دوباره امتحان کنید.",
  },
  per_ip_daily: {
    en: "You've reached today's try limit for this demo. Please come back tomorrow.",
    fa: "به سقف امتحان امروز این دمو رسیدید. لطفاً فردا دوباره سر بزنید.",
  },
  global_daily: {
    en: "This demo is getting a lot of traffic today and has reached its daily limit — please try again tomorrow.",
    fa: "امروز این دمو ترافیک زیادی داشته و به سقف روزانه‌اش رسیده — لطفاً فردا دوباره امتحان کنید.",
  },
};

function getClientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  const real = req.headers.get("x-real-ip");
  if (real) return real.trim();
  return "unknown";
}

export const POST = withErrorHandler("api.demo.generateReply", async (req) => {
  if (!isAllowedOrigin(req)) {
    throw new AppError("forbidden_origin", "Request origin not allowed", 403);
  }

  const parsed = BodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    throw new AppError(
      "invalid_body",
      parsed.error.issues[0]?.message ?? "Invalid request body",
      400,
    );
  }
  const { channel, tone, language, message } = parsed.data;
  const ip = getClientIp(req);

  const rateLimit = await checkDemoRateLimit(ip);

  // Degraded = the DB-backed rate-limit layers were unreachable and the
  // tightened in-memory ceilings took over. checkDemoRateLimit already wrote
  // the durable console signal (log() can't — it persists to the same DB);
  // this attempt is best-effort, for the case where only the RPC is broken
  // but the DB itself is reachable enough to record it.
  if (rateLimit.degraded) {
    await log("warn", "demo.rateLimit", "degraded: DB-backed limits unavailable", {
      persist: true,
      stage: "demo",
      context: { channel, language },
    });
  }

  if (!rateLimit.ok) {
    const reason = rateLimit.reason ?? "burst";
    await log("warn", "demo.rateLimit", `rejected: ${reason}`, {
      persist: true,
      stage: "demo",
      context: { reason, channel, tone, language, degraded: rateLimit.degraded ?? false },
    });
    return Response.json(
      {
        error: {
          code: "rate_limited",
          message: RATE_LIMIT_MESSAGES[reason]?.[language] ?? RATE_LIMIT_MESSAGES[reason]?.en,
          reason,
        },
      },
      { status: 429 },
    );
  }

  try {
    const result = await generateDemoReply(channel, tone, language, message);

    await log("info", "ai.demoReply", "demo reply generated", {
      persist: true,
      stage: "demo",
      context: {
        channel,
        tone,
        language,
        model: result.model,
        inputChars: message.length,
        latencyMs: result.latencyMs,
      },
    });

    return Response.json({ reply: result.reply });
  } catch (err) {
    if (err instanceof DemoGenerationError) {
      await log("error", "ai.demoReply", err.message, {
        stage: "demo",
        context: { channel, tone, language },
      });
      return Response.json(
        {
          error: {
            code: "generation_failed",
            message:
              language === "fa"
                ? "مشکلی در تولید پاسخ پیش آمد — لطفاً چند لحظه دیگر دوباره امتحان کنید."
                : "Something went wrong generating this reply — please try again in a moment.",
          },
        },
        { status: 503 },
      );
    }
    throw err;
  }
});
