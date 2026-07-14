import "server-only";
import { createServiceClient } from "@/lib/supabase/server";
import type { Message } from "@/lib/types";

// Data access for messages. Until auth lands (Step 4) everything is scoped
// to the single seeded demo business, fetched through the service client.

interface MessageRow {
  id: string;
  channel: Message["channel"];
  type: Message["type"];
  author_name: string;
  content: string;
  rating: number | null;
  received_at: string;
  status: Message["status"];
}

function toMessage(row: MessageRow): Message {
  return {
    id: row.id,
    channel: row.channel,
    type: row.type,
    authorName: row.author_name,
    content: row.content,
    rating: row.rating ?? undefined,
    receivedAt: row.received_at,
    status: row.status,
  };
}

const COLS = "id, channel, type, author_name, content, rating, received_at, status";

export async function listMessages(): Promise<Message[]> {
  const db = createServiceClient();
  const { data, error } = await db
    .from("messages")
    .select(COLS)
    .is("deleted_at", null)
    .order("received_at", { ascending: false });
  if (error) throw new Error(`listMessages: ${error.message}`);
  return (data as MessageRow[]).map(toMessage);
}

/** Internal row incl. tenant/channel plumbing — server-side workflows only. */
export interface MessageInternal extends Message {
  businessId: string;
  channelAccountId: string;
  externalId: string;
}

export async function getMessageInternal(
  id: string,
): Promise<MessageInternal | null> {
  const db = createServiceClient();
  const { data, error } = await db
    .from("messages")
    .select(`${COLS}, business_id, channel_account_id, external_id`)
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw new Error(`getMessageInternal: ${error.message}`);
  if (!data) return null;
  const row = data as MessageRow & {
    business_id: string;
    channel_account_id: string;
    external_id: string;
  };
  return {
    ...toMessage(row),
    businessId: row.business_id,
    channelAccountId: row.channel_account_id,
    externalId: row.external_id,
  };
}

export async function updateMessageStatus(
  id: string,
  status: Message["status"],
): Promise<void> {
  const db = createServiceClient();
  const { error } = await db.from("messages").update({ status }).eq("id", id);
  if (error) throw new Error(`updateMessageStatus: ${error.message}`);
}

export async function getMessageById(id: string): Promise<Message | null> {
  const db = createServiceClient();
  const { data, error } = await db
    .from("messages")
    .select(COLS)
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw new Error(`getMessageById: ${error.message}`);
  return data ? toMessage(data as MessageRow) : null;
}
