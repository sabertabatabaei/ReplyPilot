import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Sparkles, Check, Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ChannelBadge } from "@/components/inbox/channel-badge";
import { StatusBadge } from "@/components/inbox/status-badge";
import { StarRating } from "@/components/inbox/star-rating";
import { getMessageById } from "@/lib/data/messages";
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

      {/* Suggested reply — placeholder, wired up in Step 2 */}
      <Card className="border-dashed">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="size-4 text-primary" aria-hidden />
            Suggested reply
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            disabled
            rows={4}
            placeholder="An on-brand reply will be generated here…"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <Button disabled size="sm">
                <Check className="size-4" aria-hidden />
                Approve &amp; send
              </Button>
              <Button disabled size="sm" variant="outline">
                <Pencil className="size-4" aria-hidden />
                Edit
              </Button>
              <Button disabled size="sm" variant="ghost">
                <X className="size-4" aria-hidden />
                Reject
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              AI drafting arrives in Step 2.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
