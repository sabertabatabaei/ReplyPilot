"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Star,
  Camera,
  MessageCircle,
  Send,
  Mail,
  Sparkles,
  Loader2,
  Languages,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  DEMO_CHANNELS,
  DEMO_TONES,
  getSamples,
  type DemoChannel,
  type DemoLanguage,
  type DemoTone,
} from "@/lib/demo/samples";

const MAX_INPUT_CHARS = 500;

const CHANNEL_ICON: Record<DemoChannel, typeof Star> = {
  google: Star,
  instagram: Camera,
  whatsapp: MessageCircle,
  telegram: Send,
  email: Mail,
};

const STRINGS = {
  en: {
    title: "Try ReplyPilot",
    subtitle:
      "Pick a channel, a tone, and a sample message — or write your own — and see an on-brand AI reply come out.",
    channelLabel: "Channel",
    toneLabel: "Tone",
    messageLabel: "Message",
    sampleLabel: "Try a sample",
    placeholder: "Type a customer message…",
    generate: "Generate reply",
    generating: "Generating…",
    resultLabel: "AI-drafted reply",
    disclaimer:
      "This is a demo, not a real business — replies avoid inventing specific prices, policies, or promises. Requests are rate-limited to keep costs predictable.",
    channels: {
      google: "Google review",
      instagram: "Instagram DM",
      whatsapp: "WhatsApp",
      telegram: "Telegram",
      email: "Email",
    },
    tones: { formal: "Formal", friendly: "Friendly", apologetic: "Apologetic" },
    langToggle: "فارسی",
  },
  fa: {
    title: "ری‌پلای‌پایلوت رو امتحان کن",
    subtitle:
      "یک کانال، یک لحن، و یک پیام نمونه انتخاب کن — یا خودت بنویس — و ببین یک پاسخ هوش‌مصنوعیِ هم‌راستا با برند چطور درمیاد.",
    channelLabel: "کانال",
    toneLabel: "لحن",
    messageLabel: "پیام",
    sampleLabel: "یک نمونه امتحان کن",
    placeholder: "یک پیام مشتری بنویس…",
    generate: "تولید پاسخ",
    generating: "در حال تولید…",
    resultLabel: "پاسخ پیشنهادی هوش مصنوعی",
    disclaimer:
      "این یک دموست، نه یک کسب‌وکار واقعی — پاسخ‌ها از اختراع قیمت، سیاست یا وعده‌ی خاص پرهیز می‌کنن. تعداد درخواست‌ها محدود شده تا هزینه‌ها قابل پیش‌بینی بمونه.",
    channels: {
      google: "ریویو گوگل",
      instagram: "دایرکت اینستاگرام",
      whatsapp: "واتس‌اپ",
      telegram: "تلگرام",
      email: "ایمیل",
    },
    tones: { formal: "رسمی", friendly: "دوستانه", apologetic: "همدلانه" },
    langToggle: "English",
  },
} as const;

interface ApiError {
  error: { code: string; message: string; reason?: string };
}

export function EmbedDemo() {
  // ?lang=en|fa lets the host page (the marketing site) embed the variant
  // matching whatever locale page it's on, without relying on the visitor
  // to click the toggle. Falls back to Persian — the primary audience.
  const searchParams = useSearchParams();
  const initialLanguage: DemoLanguage = searchParams.get("lang") === "en" ? "en" : "fa";
  const [language, setLanguage] = useState<DemoLanguage>(initialLanguage);
  const [channel, setChannel] = useState<DemoChannel>("google");
  const [tone, setTone] = useState<DemoTone>("friendly");
  const [message, setMessage] = useState(
    () => getSamples("google", initialLanguage)[0]?.content ?? "",
  );
  const [reply, setReply] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const t = STRINGS[language];
  const dir = language === "fa" ? "rtl" : "ltr";
  const samples = getSamples(channel, language);

  // Reset the message box (to a fresh sample) and any prior result whenever
  // the channel or language changes. Adjusted directly during render rather
  // than in an effect — React's documented pattern for "state that should
  // reset when a prop/selection changes" — so it takes effect in the same
  // render instead of a redundant effect-triggered re-render.
  const selectionKey = `${channel}:${language}`;
  const [prevSelectionKey, setPrevSelectionKey] = useState(selectionKey);
  if (selectionKey !== prevSelectionKey) {
    setPrevSelectionKey(selectionKey);
    setMessage(samples[0]?.content ?? "");
    setReply(null);
    setError(null);
  }

  async function handleGenerate() {
    if (!message.trim() || loading) return;
    setLoading(true);
    setError(null);
    setReply(null);
    try {
      const res = await fetch("/api/demo/generate-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel, tone, language, message: message.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        const err = data as ApiError;
        setError(err.error?.message ?? "Something went wrong.");
        return;
      }
      setReply(data.reply as string);
    } catch {
      setError(
        language === "fa"
          ? "ارتباط با سرور برقرار نشد. لطفاً دوباره امتحان کن."
          : "Couldn't reach the server. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div dir={dir} className="mx-auto w-full max-w-2xl">
      <Card>
        <CardHeader className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-xl">
                <Sparkles className="size-5 text-primary" aria-hidden />
                {t.title}
              </CardTitle>
              <CardDescription className="mt-1.5">{t.subtitle}</CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setLanguage((l) => (l === "fa" ? "en" : "fa"))}
              className="shrink-0 gap-1.5"
            >
              <Languages className="size-4" aria-hidden />
              {t.langToggle}
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {/* Channel picker */}
          <div className="space-y-2">
            <p className="text-sm font-medium">{t.channelLabel}</p>
            <div className="flex flex-wrap gap-2">
              {DEMO_CHANNELS.map((c) => {
                const Icon = CHANNEL_ICON[c];
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setChannel(c)}
                    className={cn(
                      "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                      channel === c
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-input bg-background hover:bg-muted",
                    )}
                  >
                    <Icon className="size-3.5" aria-hidden />
                    {t.channels[c]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tone picker */}
          <div className="space-y-2">
            <p className="text-sm font-medium">{t.toneLabel}</p>
            <div className="flex flex-wrap gap-2">
              {DEMO_TONES.map((tn) => (
                <button
                  key={tn}
                  type="button"
                  onClick={() => setTone(tn)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                    tone === tn
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-input bg-background hover:bg-muted",
                  )}
                >
                  {t.tones[tn]}
                </button>
              ))}
            </div>
          </div>

          {/* Sample chips */}
          {samples.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium">{t.sampleLabel}</p>
              <div className="flex flex-wrap gap-2">
                {samples.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setMessage(s.content)}
                    className="max-w-full truncate rounded-md border border-input bg-background px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted"
                    title={s.content}
                  >
                    {s.authorName}
                    {typeof s.rating === "number" ? ` · ${"★".repeat(s.rating)}` : ""}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Message input */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">{t.messageLabel}</p>
              <span className="text-xs text-muted-foreground">
                {message.length}/{MAX_INPUT_CHARS}
              </span>
            </div>
            <Textarea
              value={message}
              onChange={(e) => setMessage(e.target.value.slice(0, MAX_INPUT_CHARS))}
              placeholder={t.placeholder}
              rows={4}
              dir={dir}
            />
          </div>

          <Button
            onClick={handleGenerate}
            disabled={loading || !message.trim()}
            className="w-full"
          >
            {loading ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                {t.generating}
              </>
            ) : (
              <>
                <Sparkles className="size-4" aria-hidden />
                {t.generate}
              </>
            )}
          </Button>

          {error && (
            <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}

          {reply && (
            <div className="space-y-1.5 rounded-md border bg-muted/40 p-4">
              <div className="flex items-center gap-1.5">
                <Badge variant="secondary" className="gap-1 font-normal">
                  <Sparkles className="size-3" aria-hidden />
                  {t.resultLabel}
                </Badge>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed">{reply}</p>
            </div>
          )}

          <p className="text-center text-xs text-muted-foreground">{t.disclaimer}</p>
        </CardContent>
      </Card>
    </div>
  );
}
