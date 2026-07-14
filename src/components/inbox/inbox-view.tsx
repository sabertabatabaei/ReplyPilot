"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Inbox as InboxIcon } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { ChannelBadge } from "@/components/inbox/channel-badge";
import { StatusBadge } from "@/components/inbox/status-badge";
import { StarRating } from "@/components/inbox/star-rating";
import { timeAgo } from "@/lib/format";
import {
  CHANNEL_LABELS,
  STATUS_LABELS,
  CHANNELS,
  STATUSES,
  type Channel,
  type Message,
  type MessageStatus,
} from "@/lib/types";

type ChannelFilter = Channel | "all";
type StatusFilter = MessageStatus | "all";

export function InboxView({ messages }: { messages: Message[] }) {
  const [channel, setChannel] = useState<ChannelFilter>("all");
  const [status, setStatus] = useState<StatusFilter>("all");

  const filtered = useMemo(
    () =>
      messages.filter(
        (m) =>
          (channel === "all" || m.channel === channel) &&
          (status === "all" || m.status === status),
      ),
    [messages, channel, status],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Select
          value={channel}
          onValueChange={(v) => setChannel(v as ChannelFilter)}
        >
          <SelectTrigger className="w-[160px]" aria-label="Filter by channel">
            <SelectValue placeholder="Channel" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All channels</SelectItem>
            {CHANNELS.map((c) => (
              <SelectItem key={c} value={c}>
                {CHANNEL_LABELS[c]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={status}
          onValueChange={(v) => setStatus(v as StatusFilter)}
        >
          <SelectTrigger className="w-[160px]" aria-label="Filter by status">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {STATUS_LABELS[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <span className="text-sm text-muted-foreground">
          {filtered.length} {filtered.length === 1 ? "message" : "messages"}
        </span>
      </div>

      {filtered.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-2 py-16 text-center">
          <InboxIcon className="size-8 text-muted-foreground" aria-hidden />
          <p className="text-sm text-muted-foreground">
            No messages match these filters.
          </p>
        </Card>
      ) : (
        <div className="divide-y overflow-hidden rounded-lg border bg-card">
          {filtered.map((m) => (
            <Link
              key={m.id}
              href={`/inbox/${m.id}`}
              className="flex items-start gap-4 px-4 py-3.5 transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <ChannelBadge channel={m.channel} />
                  <span className="font-medium">{m.authorName}</span>
                  {typeof m.rating === "number" && (
                    <StarRating rating={m.rating} />
                  )}
                </div>
                <p className="line-clamp-2 text-sm text-muted-foreground">
                  {m.content}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1.5">
                <StatusBadge status={m.status} />
                <span
                  className="text-xs text-muted-foreground"
                  suppressHydrationWarning
                >
                  {timeAgo(m.receivedAt)}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
