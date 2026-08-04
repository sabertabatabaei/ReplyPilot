import type { Channel, MessageType } from "@/lib/types";

// Shared adapter interface — every channel (google, instagram, whatsapp,
// telegram) implements this. New channel = new file. Live adapters arrive
// in Step 3; until then getAdapter() returns the MockAdapter for every
// channel.

/** A message as fetched from a channel, before it's stored. */
export interface NormalizedMessage {
  externalId: string;
  channel: Channel;
  type: MessageType;
  authorName: string;
  content: string;
  rating?: number;
  receivedAt: string; // ISO 8601
}

export interface ChannelAccountRef {
  id: string;
  businessId: string;
  channel: Channel;
  externalId: string;
}

export interface SendResult {
  ok: boolean;
  /** Channel-side id of the sent reply, when available. */
  externalId?: string;
  error?: string;
}

export interface ChannelAdapter {
  channel: Channel;
  /** Pull new/updated messages (used by polling; webhook channels may no-op). */
  fetchMessages(account: ChannelAccountRef): Promise<NormalizedMessage[]>;
  /** Send a reply to a specific message on the channel. */
  sendReply(
    account: ChannelAccountRef,
    messageExternalId: string,
    text: string,
  ): Promise<SendResult>;
  /** Verify an incoming webhook request's signature (webhook channels only). */
  verifyWebhook?(req: Request): Promise<boolean>;
}

export type ChannelMode = "mock" | "live";

export function getChannelMode(channel: Channel): ChannelMode {
  const raw = {
    google: process.env.CHANNEL_GOOGLE_MODE,
    instagram: process.env.CHANNEL_INSTAGRAM_MODE,
    whatsapp: process.env.CHANNEL_WHATSAPP_MODE,
    telegram: process.env.CHANNEL_TELEGRAM_MODE,
  }[channel];
  return raw === "live" ? "live" : "mock"; // mock is the safe default
}
