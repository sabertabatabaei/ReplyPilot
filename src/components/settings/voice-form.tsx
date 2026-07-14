"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { saveVoiceAction } from "@/app/(dashboard)/settings/voice/actions";
import type { BrandVoiceProfile } from "@/lib/types";

export function VoiceForm({ initial }: { initial: BrandVoiceProfile | null }) {
  const [tone, setTone] = useState(initial?.toneDescription ?? "");
  const [sampleReplies, setSampleReplies] = useState<string[]>([
    initial?.sampleReplies?.[0] ?? "",
    initial?.sampleReplies?.[1] ?? "",
    initial?.sampleReplies?.[2] ?? "",
  ]);
  const [signature, setSignature] = useState(initial?.signature ?? "");
  const [doNotSay, setDoNotSay] = useState(
    (initial?.doNotSay ?? []).join(", "),
  );
  const [isPending, startTransition] = useTransition();

  function updateSample(index: number, value: string) {
    setSampleReplies((prev) =>
      prev.map((s, i) => (i === index ? value : s)),
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await saveVoiceAction({
        toneDescription: tone,
        sampleReplies: sampleReplies.filter((s) => s.trim().length > 0),
        language: initial?.language ?? "en",
        signature,
        doNotSay: doNotSay.split(",").map((s) => s.trim()).filter(Boolean),
      });
      if (result.ok) {
        toast.success("Brand voice saved");
      } else {
        toast.error(result.error ?? "Something went wrong.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Tone of voice</CardTitle>
          <CardDescription>
            Describe how your brand sounds. The AI uses this to match your style.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <Label htmlFor="tone">Tone description</Label>
            <Textarea
              id="tone"
              rows={3}
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              placeholder="e.g. Warm, playful, and concise…"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Sample replies</CardTitle>
          <CardDescription>
            Paste up to three replies you&apos;ve written before, so the AI can
            learn your phrasing.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {sampleReplies.map((reply, i) => (
            <div key={i} className="space-y-2">
              <Label htmlFor={`sample-${i}`}>Example {i + 1}</Label>
              <Textarea
                id={`sample-${i}`}
                rows={2}
                value={reply}
                onChange={(e) => updateSample(i, e.target.value)}
                placeholder="Paste a real reply you're proud of…"
              />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Guardrails</CardTitle>
          <CardDescription>
            A signature to append, and words the AI should never use.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="signature">Signature</Label>
            <Input
              id="signature"
              value={signature}
              onChange={(e) => setSignature(e.target.value)}
              placeholder="— The team at Your Business"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="donotsay">Never say (comma separated)</Label>
            <Input
              id="donotsay"
              value={doNotSay}
              onChange={(e) => setDoNotSay(e.target.value)}
              placeholder="e.g. cheap, guarantee"
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" disabled={isPending}>
          {isPending ? "Saving…" : "Save brand voice"}
        </Button>
      </div>
    </form>
  );
}
