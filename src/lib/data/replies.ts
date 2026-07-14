import "server-only";
import { createServiceClient } from "@/lib/supabase/server";

// Data access for the replies table.

export interface ReplyRecord {
  id: string;
  messageId: string;
  draft: string;
  final: string | null;
  generatedBy: "ai" | "human";
  edited: boolean;
  sentAt: string | null;
  sendStatus: "pending" | "sent" | "failed";
  error: string | null;
}

interface ReplyRow {
  id: string;
  message_id: string;
  draft: string;
  final: string | null;
  generated_by: "ai" | "human";
  edited: boolean;
  sent_at: string | null;
  send_status: "pending" | "sent" | "failed";
  error: string | null;
}

const COLS =
  "id, message_id, draft, final, generated_by, edited, sent_at, send_status, error";

function toRecord(row: ReplyRow): ReplyRecord {
  return {
    id: row.id,
    messageId: row.message_id,
    draft: row.draft,
    final: row.final,
    generatedBy: row.generated_by,
    edited: row.edited,
    sentAt: row.sent_at,
    sendStatus: row.send_status,
    error: row.error,
  };
}

export async function getLatestReply(
  messageId: string,
): Promise<ReplyRecord | null> {
  const db = createServiceClient();
  const { data, error } = await db
    .from("replies")
    .select(COLS)
    .eq("message_id", messageId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`getLatestReply: ${error.message}`);
  return data ? toRecord(data as ReplyRow) : null;
}

/** Replaces any pending draft for the message with a fresh AI draft. */
export async function replaceDraft(
  messageId: string,
  businessId: string,
  draft: string,
): Promise<ReplyRecord> {
  const db = createServiceClient();
  const { error: delErr } = await db
    .from("replies")
    .delete()
    .eq("message_id", messageId)
    .eq("send_status", "pending");
  if (delErr) throw new Error(`replaceDraft(delete): ${delErr.message}`);

  const { data, error } = await db
    .from("replies")
    .insert({
      message_id: messageId,
      business_id: businessId,
      draft,
      generated_by: "ai",
    })
    .select(COLS)
    .single();
  if (error) throw new Error(`replaceDraft(insert): ${error.message}`);
  return toRecord(data as ReplyRow);
}
