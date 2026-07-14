import { z } from "zod";
import { AppError, withErrorHandler } from "@/lib/errors";
import { log } from "@/lib/logger";
import { AiGenerationError, generateReply } from "@/lib/ai/generateReply";
import { getMessageInternal, updateMessageStatus } from "@/lib/data/messages";
import { getVoiceProfile } from "@/lib/data/voice";
import { replaceDraft } from "@/lib/data/replies";
import type { BrandVoiceProfile } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60; // two Claude attempts + DB writes fit comfortably

const BodySchema = z.object({
  messageId: z.string().uuid(),
  // Dev-only failure injection (ignored in production) to exercise
  // the retry → needs_human path.
  simulateInvalid: z.boolean().optional(),
});

const FALLBACK_VOICE: BrandVoiceProfile = {
  toneDescription: "Warm, friendly and professional.",
  sampleReplies: [],
  language: "en",
  signature: "",
  doNotSay: [],
};

export const POST = withErrorHandler("api.ai.generateReply", async (req) => {
  const parsed = BodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    throw new AppError("invalid_body", "Expected { messageId: uuid }", 400);
  }
  const { messageId, simulateInvalid } = parsed.data;

  const message = await getMessageInternal(messageId);
  if (!message) throw new AppError("message_not_found", "Message not found", 404);
  if (message.status === "sent") {
    throw new AppError(
      "already_sent",
      "This message already has a sent reply",
      409,
    );
  }

  const voice = (await getVoiceProfile()) ?? FALLBACK_VOICE;

  try {
    const result = await generateReply(message, voice, { simulateInvalid });

    const reply = await replaceDraft(messageId, message.businessId, result.reply);
    await updateMessageStatus(messageId, "drafted");

    // Per-generation metrics (info level, explicitly persisted → /dev/logs).
    // No customer content in the log — ids and numbers only.
    await log("info", "ai.generateReply", "reply generated", {
      persist: true,
      stage: "stage2",
      businessId: message.businessId,
      context: {
        messageId,
        model: result.model,
        inputChars: result.inputChars,
        latencyMs: result.latencyMs,
        confidence: result.confidence,
        flags: result.flags,
        retried: result.retried,
      },
    });

    return Response.json({
      replyId: reply.id,
      reply: result.reply,
      confidence: result.confidence,
      flags: result.flags,
      status: "drafted",
    });
  } catch (err) {
    if (err instanceof AiGenerationError) {
      // Final failure → human takes over. Logged, surfaced, never silent.
      await updateMessageStatus(messageId, "needs_human");
      await log("error", "ai.generateReply", err.message, {
        stage: "stage2",
        businessId: message.businessId,
        context: { messageId, attempts: err.attempts },
      });
      return Response.json(
        {
          error: {
            code: "needs_human",
            message:
              "AI could not produce a safe reply. The message is marked for human review.",
          },
        },
        { status: 422 },
      );
    }
    throw err;
  }
});
