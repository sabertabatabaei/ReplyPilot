"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Sparkles,
  Check,
  X,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { Message } from "@/lib/types";
import type { ReplyRecord } from "@/lib/data/replies";
import {
  approveAndSendAction,
  rejectDraftAction,
} from "@/app/(dashboard)/inbox/[messageId]/actions";

interface GenerateResponse {
  reply: string;
  confidence: number;
  flags: string[];
  error?: { code: string; message: string };
}

function flagLabel(flag: string): string {
  return flag.replaceAll("_", " ");
}

export function ReplyPanel({
  message,
  initialReply,
}: {
  message: Message;
  initialReply: ReplyRecord | null;
}) {
  const router = useRouter();
  const [text, setText] = useState(initialReply?.draft ?? "");
  const [confidence, setConfidence] = useState<number | null>(null);
  const [flags, setFlags] = useState<string[]>([]);
  const [generating, setGenerating] = useState(false);
  const [isPending, startTransition] = useTransition();

  const hasDraft =
    text.trim().length > 0 &&
    (initialReply?.sendStatus === "pending" || confidence !== null);

  // Sent state: show the final reply read-only.
  if (message.status === "sent" && initialReply?.sendStatus === "sent") {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CheckCircle2 className="size-4 text-emerald-600" aria-hidden />
            Reply sent
            {initialReply.edited && (
              <Badge variant="secondary" className="font-normal">
                edited before sending
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="whitespace-pre-wrap rounded-md bg-muted/50 p-4 text-sm leading-relaxed">
            {initialReply.final}
          </p>
        </CardContent>
      </Card>
    );
  }

  async function handleGenerate() {
    setGenerating(true);
    try {
      const res = await fetch("/api/ai/generate-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId: message.id }),
      });
      const data = (await res.json()) as GenerateResponse;

      if (!res.ok) {
        if (data.error?.code === "needs_human") {
          toast.warning("Needs human review", {
            description: data.error.message,
          });
          router.refresh();
        } else {
          toast.error(data.error?.message ?? "Generation failed.");
        }
        return;
      }

      setText(data.reply);
      setConfidence(data.confidence);
      setFlags(data.flags);
      router.refresh();
    } catch {
      toast.error("Could not reach the AI service.");
    } finally {
      setGenerating(false);
    }
  }

  function handleApprove() {
    startTransition(async () => {
      const result = await approveAndSendAction(message.id, text);
      if (result.ok) {
        toast.success("Reply sent", {
          description: "Mock send for now — live channels arrive in Step 3.",
        });
        router.refresh();
      } else {
        toast.error(result.error ?? "Sending failed.");
      }
    });
  }

  function handleReject() {
    startTransition(async () => {
      const result = await rejectDraftAction(message.id);
      if (result.ok) {
        setText("");
        setConfidence(null);
        setFlags([]);
        toast("Draft discarded", { description: "Message returned to New." });
        router.refresh();
      } else {
        toast.error(result.error ?? "Could not discard the draft.");
      }
    });
  }

  const busy = generating || isPending;

  return (
    <Card className={hasDraft ? "" : "border-dashed"}>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="size-4 text-primary" aria-hidden />
            Suggested reply
          </CardTitle>
          <div className="flex flex-wrap items-center gap-1.5">
            {confidence !== null && (
              <Badge
                className={cn(
                  "font-medium",
                  confidence >= 0.7
                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
                    : confidence >= 0.5
                      ? "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
                      : "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300",
                )}
              >
                {Math.round(confidence * 100)}% confidence
              </Badge>
            )}
            {flags.map((f) => (
              <Badge key={f} variant="outline" className="gap-1 font-normal">
                <AlertTriangle className="size-3 text-amber-500" aria-hidden />
                {flagLabel(f)}
              </Badge>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Textarea
          rows={5}
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={busy}
          placeholder="Generate an on-brand reply, or write your own…"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={text.trim() ? "outline" : "default"}
              onClick={handleGenerate}
              disabled={busy}
            >
              {generating ? (
                <RefreshCw className="size-4 animate-spin" aria-hidden />
              ) : (
                <Sparkles className="size-4" aria-hidden />
              )}
              {generating
                ? "Generating…"
                : text.trim()
                  ? "Regenerate"
                  : "Generate reply"}
            </Button>
            <Button
              size="sm"
              onClick={handleApprove}
              disabled={busy || !text.trim()}
            >
              <Check className="size-4" aria-hidden />
              Approve &amp; send
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={handleReject}
              disabled={busy || !initialReply || initialReply.sendStatus !== "pending"}
            >
              <X className="size-4" aria-hidden />
              Reject
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Edit freely before sending — you stay in control.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
