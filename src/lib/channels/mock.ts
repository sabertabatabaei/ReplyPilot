import "server-only";
import { AppError } from "@/lib/errors";
import { log } from "@/lib/logger";
import type { Channel } from "@/lib/types";
import {
  getChannelMode,
  type ChannelAccountRef,
  type ChannelAdapter,
  type NormalizedMessage,
  type SendResult,
} from "@/lib/channels/types";

// MockAdapter: lets the entire product work with zero external approvals.
// fetchMessages returns nothing new (seed data already fills the inbox);
// sendReply simulates a successful send with a little latency.

function createMockAdapter(channel: Channel): ChannelAdapter {
  return {
    channel,

    async fetchMessages(_account: ChannelAccountRef): Promise<NormalizedMessage[]> {
      return [];
    },

    async sendReply(
      account: ChannelAccountRef,
      messageExternalId: string,
      text: string,
    ): Promise<SendResult> {
      await new Promise((r) => setTimeout(r, 300)); // simulate network
      await log("info", `channel.${channel}.mock.send`, "mock reply sent", {
        persist: true,
        businessId: account.businessId,
        context: { messageExternalId, replyLength: text.length },
      });
      return { ok: true, externalId: `mock-sent-${Date.now()}` };
    },
  };
}

const mockAdapters: Record<Channel, ChannelAdapter> = {
  google: createMockAdapter("google"),
  instagram: createMockAdapter("instagram"),
  whatsapp: createMockAdapter("whatsapp"),
  telegram: createMockAdapter("telegram"),
};

export function getAdapter(channel: Channel): ChannelAdapter {
  if (getChannelMode(channel) === "live") {
    // Live adapters land in Step 3 (google first, meta behind App Review).
    throw new AppError(
      "channel_not_implemented",
      `Live mode for "${channel}" is not available yet — set CHANNEL_${channel.toUpperCase()}_MODE=mock`,
      501,
    );
  }
  return mockAdapters[channel];
}
