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

// Public, unauthenticated route — this is the whole point of the demo.
// Protected instead by: input/output caps, and three rate-limit layers
// (burst, per-IP daily, global daily) in lib/demo/rateLimit.ts.

export const dynamic = "force-dynamic";
export const maxDuration = 30;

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
  if (!rateLimit.ok) {
    const reason = rateLimit.reason ?? "burst";
    await log("warn", "demo.rateLimit", `rejected: ${reason}`, {
      persist: true,
      stage: "demo",
      context: { reason, channel, tone, language },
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
