import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ChannelBadge } from "@/components/inbox/channel-badge";
import { StatusBadge } from "@/components/inbox/status-badge";
import { StarRating } from "@/components/inbox/star-rating";
import { ReplyPanel } from "@/components/inbox/reply-panel";
import { getMessageById } from "@/lib/data/messages";
import { getLatestReply } from "@/lib/data/replies";
import { formatDateTime } from "@/lib/format";
import { CHANNEL_LABELS } from "@/lib/types";

export const dynamic = "force-dynamic";

function initials(name: string): string {
  const clean = name.replace(/^\+|[^\p{L}\p{N} ]/gu, "").trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export default async function MessageDetailPage({
  params,
}: {
  params: Promise<{ messageId: string }>;
}) {
  const { messageId } = await params;
  const message = await getMessageById(messageId);
  if (!message) notFound();

  const reply = await getLatestReply(messageId);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        href="/inbox"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Back to inbox
      </Link>

      {/* Incoming message */}
      <Card>
        <CardHeader className="flex flex-row items-start gap-4 space-y-0">
          <Avatar>
            <AvatarFallback>{initials(message.authorName)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">{message.authorName}</span>
              <ChannelBadge channel={message.channel} />
              <StatusBadge status={message.status} />
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              <span>
                {message.type === "review"
                  ? `${CHANNEL_LABELS[message.channel]} review`
                  : `${CHANNEL_LABELS[message.channel]} message`}
              </span>
              <span>·</span>
              <span>{formatDateTime(message.receivedAt)}</span>
              {typeof message.rating === "number" && (
                <StarRating rating={message.rating} />
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-relaxed">{message.content}</p>
        </CardContent>
      </Card>

      <ReplyPanel message={message} initialReply={reply} />
    </div>
  );
}
