"use server";

import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { getMessageInternal, updateMessageStatus } from "@/lib/data/messages";
import { getLatestReply } from "@/lib/data/replies";
import { getAdapter } from "@/lib/channels/mock";
import { log } from "@/lib/logger";

export interface ActionResult {
  ok: boolean;
  error?: string;
}

/**
 * Approve (optionally edited) draft and send via the channel adapter.
 * Send is mock in Step 2 — the adapter simulates success; real sends
 * arrive with the live adapters in Step 3.
 */
export async function approveAndSendAction(
  messageId: string,
  finalText: string,
): Promise<ActionResult> {
  try {
    const text = finalText.trim().slice(0, 1500);
    if (!text) return { ok: false, error: "Reply text is empty." };

    const message = await getMessageInternal(messageId);
    if (!message) return { ok: false, error: "Message not found." };
    if (message.status === "sent")
      return { ok: false, error: "Already sent." };

    const reply = await getLatestReply(messageId);
    if (!reply || reply.sendStatus !== "pending")
      return { ok: false, error: "No pending draft to send. Generate one first." };

    const adapter = getAdapter(message.channel);
    const sendResult = await adapter.sendReply(
      {
        id: message.channelAccountId,
        businessId: message.businessId,
        channel: message.channel,
        externalId: message.externalId,
      },
      message.externalId,
      text,
    );

    const db = createServiceClient();
    const { error } = await db
      .from("replies")
      .update({
        final: text,
        edited: text !== reply.draft,
        send_status: sendResult.ok ? "sent" : "failed",
        sent_at: sendResult.ok ? new Date().toISOString() : null,
        error: sendResult.ok ? null : (sendResult.error ?? "send failed"),
      })
      .eq("id", reply.id);
    if (error) throw new Error(`approve(update reply): ${error.message}`);

    if (!sendResult.ok) {
      await log("error", `channel.${message.channel}.send`, "send failed", {
        businessId: message.businessId,
        context: { messageId, replyId: reply.id, error: sendResult.error },
      });
      return { ok: false, error: "Sending failed — logged for review." };
    }

    await updateMessageStatus(messageId, "sent");
    revalidatePath(`/inbox/${messageId}`);
    revalidatePath("/inbox");
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await log("error", "inbox.approveAndSend", msg, {
      stack: err instanceof Error ? err.stack : undefined,
      context: { messageId },
    });
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

/** Reject the AI draft: discard it and return the message to "new". */
export async function rejectDraftAction(
  messageId: string,
): Promise<ActionResult> {
  try {
    const message = await getMessageInternal(messageId);
    if (!message) return { ok: false, error: "Message not found." };
    if (message.status === "sent")
      return { ok: false, error: "Already sent." };

    const db = createServiceClient();
    const { error } = await db
      .from("replies")
      .delete()
      .eq("message_id", messageId)
      .eq("send_status", "pending");
    if (error) throw new Error(`reject(delete): ${error.message}`);

    await updateMessageStatus(messageId, "new");
    revalidatePath(`/inbox/${messageId}`);
    revalidatePath("/inbox");
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await log("error", "inbox.rejectDraft", msg, {
      stack: err instanceof Error ? err.stack : undefined,
      context: { messageId },
    });
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}
