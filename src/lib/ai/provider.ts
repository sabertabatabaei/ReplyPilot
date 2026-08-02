import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";

// The single point where this codebase talks to Claude. Every AI feature
// (the business inbox's generateReply, the public demo's demoReply) calls
// through here — swapping models or providers later touches only this file.
// One call, no retry policy and no domain validation: callers own those,
// since "how many retries" and "what makes output acceptable" differ per
// use case (do_not_say filtering, output length caps, etc.).

const REQUEST_TIMEOUT_MS = 20_000; // stay well under serverless limits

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

export interface StructuredCallInput<T> {
  model: string;
  system: string;
  userMessage: string;
  schema: z.ZodType<T>;
  maxTokens?: number;
}

export type StructuredCallResult<T> =
  | { ok: true; data: T }
  | { ok: false; reason: string };

/**
 * One Claude call with structured output (tool-use under the hood via the
 * SDK), schema-validated. Returns a result union instead of throwing for
 * expected failure modes (refusal, truncation, schema mismatch) — only
 * genuinely unexpected errors (network, auth) are caught and folded into
 * the same shape, so callers never need a try/catch of their own.
 */
export async function callStructured<T>({
  model,
  system,
  userMessage,
  schema,
  maxTokens = 1024,
}: StructuredCallInput<T>): Promise<StructuredCallResult<T>> {
  const client = getClient();
  try {
    const response = await client.messages.parse({
      model,
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: userMessage }],
      output_config: { format: zodOutputFormat(schema) },
    });

    if (response.stop_reason === "refusal") {
      return { ok: false, reason: "model refused the request" };
    }
    if (response.stop_reason === "max_tokens") {
      return { ok: false, reason: "output was truncated (max_tokens)" };
    }
    if (!response.parsed_output) {
      return {
        ok: false,
        reason: "output did not match the required JSON schema",
      };
    }

    const check = schema.safeParse(response.parsed_output);
    if (!check.success) {
      return {
        ok: false,
        reason: `schema validation failed: ${check.error.issues
          .map((i) => i.message)
          .join("; ")}`,
      };
    }
    return { ok: true, data: check.data };
  } catch (err) {
    const reason =
      err instanceof Anthropic.APIError
        ? `API error ${err.status ?? "?"}: ${err.message}`
        : err instanceof Error
          ? err.message
          : String(err);
    return { ok: false, reason };
  }
}
