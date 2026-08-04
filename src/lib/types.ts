// Core domain types for ReplyPilot.
// These mirror the future Supabase schema so Step 2 can swap mock data -> DB
// with minimal changes. See db plan in CLAUDE.md.

export type Channel = "google" | "instagram" | "whatsapp" | "telegram";

export type MessageType = "review" | "dm";

export type MessageStatus =
  | "new"
  | "drafted"
  | "approved"
  | "sent"
  | "ignored"
  | "needs_human";

export interface Message {
  id: string;
  channel: Channel;
  type: MessageType;
  /** Display name of the reviewer / sender. */
  authorName: string;
  /** Full text of the review or message. */
  content: string;
  /** Star rating 1-5, only present for reviews. */
  rating?: number;
  /** ISO 8601 timestamp of when the message was received. */
  receivedAt: string;
  status: MessageStatus;
}

export interface BrandVoiceProfile {
  toneDescription: string;
  /** Up to 3 example replies the owner has written before. */
  sampleReplies: string[];
  language: string;
  signature: string;
  /** Words / phrases the AI must never use. */
  doNotSay: string[];
}

export const CHANNELS: Channel[] = ["google", "instagram", "whatsapp", "telegram"];

export const STATUSES: MessageStatus[] = [
  "new",
  "drafted",
  "approved",
  "sent",
  "ignored",
  "needs_human",
];

export const CHANNEL_LABELS: Record<Channel, string> = {
  google: "Google",
  instagram: "Instagram",
  whatsapp: "WhatsApp",
  telegram: "Telegram",
};

export const STATUS_LABELS: Record<MessageStatus, string> = {
  new: "New",
  drafted: "Drafted",
  approved: "Approved",
  sent: "Sent",
  ignored: "Ignored",
  needs_human: "Needs human",
};
