import "server-only";
import { log } from "@/lib/logger";
import { callStructured } from "@/lib/ai/provider";
import {
  buildSystemPrompt,
  buildUserMessage,
  MAX_CUSTOMER_CONTENT_CHARS,
} from "@/lib/ai/prompt";
import { findBannedPhrases, ReplySchema } from "@/lib/ai/validate";
import type { BrandVoiceProfile, Message } from "@/lib/types";

// Business-inbox reply generation: one retry, do_not_say hard filter.
// Guarantees: the returned reply is schema-valid AND passed the do_not_say
// filter. Anything else throws AiGenerationError → caller sets needs_human.

const DEFAULT_MODEL = "claude-opus-4-8";
const SIMPLE_MODEL = "claude-haiku-4-5"; // cheaper model for simple messages (per spec)
const MAX_ATTEMPTS = 2; // 1 try + 1 retry

export class AiGenerationError extends Error {
  constructor(
    message: string,
    public attempts: number,
  ) {
    super(message);
    this.name = "AiGenerationError";
  }
}

export interface GenerationResult {
  reply: string;
  confidence: number;
  flags: string[];
  model: string;
  latencyMs: number;
  retried: boolean;
  inputChars: number;
}

/**
 * Simple messages (short, positive/neutral DMs and good reviews) go to the
 * cheaper model; anything sensitive or long gets the most capable one.
 */
function pickModel(message: Message): string {
  const sensitive =
    (message.rating != null && message.rating <= 3) ||
    message.content.length > 600;
  return sensitive ? DEFAULT_MODEL : SIMPLE_MODEL;
}

export async function generateReply(
  message: Message,
  voice: BrandVoiceProfile,
  opts: { simulateInvalid?: boolean } = {},
): Promise<GenerationResult> {
  const model = pickModel(message);
  const system = buildSystemPrompt(voice);
  const userMessage = buildUserMessage(message);
  const inputChars = Math.min(
    message.content.length,
    MAX_CUSTOMER_CONTENT_CHARS,
  );
  // Dev-only failure injection so the retry → needs_human path is testable.
  const simulateInvalid =
    opts.simulateInvalid === true && process.env.NODE_ENV !== "production";

  const started = Date.now();
  let lastError = "unknown";

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    // On retry, tell the model exactly what was wrong with the previous output.
    const retryNote =
      attempt > 1
        ? `\n\nYour previous attempt was rejected: ${lastError}. Fix this and answer again.`
        : "";

    const result = await callStructured({
      model,
      system,
      userMessage: userMessage + retryNote,
      schema: ReplySchema,
      maxTokens: 1024,
    });

    if (!result.ok) {
      lastError = result.reason;
      if (lastError.startsWith("API error") || lastError.includes("timeout")) {
        await log("warn", "ai.generateReply", `attempt ${attempt} failed`, {
          context: { model, attempt, error: lastError, messageId: message.id },
        });
      }
      continue;
    }

    // Failure injection corrupts every attempt so both the retry AND the
    // final needs_human path are exercised in one test call.
    if (simulateInvalid) {
      lastError = "simulated invalid output (dev test)";
      continue;
    }

    // do_not_say filter — a banned phrase is a hard failure, never sent.
    const banned = findBannedPhrases(result.data.reply, voice.doNotSay);
    if (banned.length > 0) {
      lastError = `reply contained banned phrase(s): ${banned.join(", ")} — these must never appear`;
      continue;
    }

    return {
      ...result.data,
      model,
      latencyMs: Date.now() - started,
      retried: attempt > 1,
      inputChars,
    };
  }

  throw new AiGenerationError(
    `generation failed after ${MAX_ATTEMPTS} attempts: ${lastError}`,
    MAX_ATTEMPTS,
  );
}
