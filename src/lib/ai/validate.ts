import { z } from "zod";

// Contract for every AI-generated reply. Enforced twice: once by the API's
// structured-output format, once here with zod (defense in depth — rule:
// no AI output is ever used without validation).

export const KNOWN_FLAGS = [
  "serious_complaint",
  "refund_or_billing",
  "legal_risk",
  "safety_concern",
  "needs_more_info",
  "spam_or_irrelevant",
] as const;

export const ReplySchema = z.object({
  reply: z.string().min(1).max(1500),
  confidence: z.number().min(0).max(1),
  flags: z.array(z.string().max(40)).max(8),
});

export type AiReply = z.infer<typeof ReplySchema>;

/**
 * Case-insensitive check of the brand's "never say" list against a reply.
 * Returns the banned phrases that appear (empty array = clean).
 */
export function findBannedPhrases(reply: string, doNotSay: string[]): string[] {
  const lower = reply.toLowerCase();
  return doNotSay
    .map((p) => p.trim())
    .filter((p) => p.length > 0 && lower.includes(p.toLowerCase()));
}
