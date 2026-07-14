import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { log } from "@/lib/logger";
import {
  buildSystemPrompt,
  buildUserMessage,
  MAX_CUSTOMER_CONTENT_CHARS,
} from "@/lib/ai/prompt";
import {
  findBannedPhrases,
  ReplySchema,
  type AiReply,
} from "@/lib/ai/validate";
import type { BrandVoiceProfile, Message } from "@/lib/types";

// Claude call with structured output + zod validation + one retry.
// Guarantees: the returned reply is schema-valid AND passed the do_not_say
// filter. Anything else throws AiGenerationError → caller sets needs_human.

const DEFAULT_MODEL = "claude-opus-4-8";
const SIMPLE_MODEL = "claude-haiku-4-5"; // cheaper model for simple messages (per spec)
const REQUEST_TIMEOUT_MS = 20_000; // stay well under serverless limits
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

export interface GenerationResult extends AiReply {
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

let cachedClient: Anthropic | null = null;
function getClient(): Anthropic {
  if (cachedClient) return cachedClient;
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error("ANTHROPIC_API_KEY is not set");
  }
  cachedClient = new Anthropic({
    timeout: REQUEST_TIMEOUT_MS, // ms; SDK aborts the request past this
    maxRetries: 1, // network/5xx retries handled by the SDK
  });
  return cachedClient;
}

export async function generateReply(
  message: Message,
  voice: BrandVoiceProfile,
  opts: { simulateInvalid?: boolean } = {},
): Promise<GenerationResult> {
  const client = getClient();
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

    let parsed: AiReply | null = null;
    try {
      const response = await client.messages.parse({
        model,
        max_tokens: 1024,
        system,
        messages: [{ role: "user", content: userMessage + retryNote }],
        output_config: { format: zodOutputFormat(ReplySchema) },
      });

      if (response.stop_reason === "refusal") {
        lastError = "model refused the request";
        continue;
      }
      if (response.stop_reason === "max_tokens") {
        lastError = "output was truncated (max_tokens)";
        continue;
      }

      // Failure injection corrupts every attempt so both the retry AND the
      // final needs_human path are exercised in one test call.
      parsed = simulateInvalid ? null : response.parsed_output;
    } catch (err) {
      // Timeouts, connection errors, 4xx/5xx that the SDK didn't recover.
      lastError =
        err instanceof Anthropic.APIError
          ? `API error ${err.status ?? "?"}: ${err.message}`
          : err instanceof Error
            ? err.message
            : String(err);
      await log("warn", "ai.generateReply", `attempt ${attempt} failed`, {
        context: { model, attempt, error: lastError, messageId: message.id },
      });
      continue;
    }

    if (!parsed) {
      lastError = "output did not match the required JSON schema";
      continue;
    }

    // Second validation layer (defense in depth).
    const check = ReplySchema.safeParse(parsed);
    if (!check.success) {
      lastError = `schema validation failed: ${check.error.issues
        .map((i) => i.message)
        .join("; ")}`;
      continue;
    }

    // do_not_say filter — a banned phrase is a hard failure, never sent.
    const banned = findBannedPhrases(check.data.reply, voice.doNotSay);
    if (banned.length > 0) {
      lastError = `reply contained banned phrase(s): ${banned.join(", ")} — these must never appear`;
      continue;
    }

    return {
      ...check.data,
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
