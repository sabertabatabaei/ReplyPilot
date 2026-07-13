import Link from "next/link";
import { Bot, Star, Camera, MessageCircle, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

const CHANNELS = [
  { icon: Star, label: "Google reviews", tone: "text-amber-500" },
  { icon: Camera, label: "Instagram DMs", tone: "text-pink-500" },
  { icon: MessageCircle, label: "WhatsApp", tone: "text-emerald-500" },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-5">
        <span className="flex items-center gap-2 text-lg font-semibold">
          <Bot className="size-5 text-primary" aria-hidden />
          ReplyPilot
        </span>
        <Button asChild variant="ghost" size="sm">
          <Link href="/inbox">Open dashboard</Link>
        </Button>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center px-6 py-20 text-center">
        <span className="mb-6 inline-flex items-center rounded-full border bg-muted/50 px-3 py-1 text-xs font-medium text-muted-foreground">
          For local businesses
        </span>
        <h1 className="max-w-3xl text-balance text-4xl font-bold tracking-tight sm:text-5xl">
          On-brand replies to every review and message — in one click.
        </h1>
        <p className="mt-5 max-w-xl text-balance text-lg text-muted-foreground">
          ReplyPilot brings your Google reviews, Instagram DMs and WhatsApp into
          one inbox, drafts replies in your brand&apos;s voice, and lets you
          approve, edit, or auto-send.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button asChild size="lg">
            <Link href="/inbox">
              Try the demo inbox
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/settings/voice">Set your brand voice</Link>
          </Button>
        </div>

        <div className="mt-16 flex flex-wrap items-center justify-center gap-x-8 gap-y-4">
          {CHANNELS.map(({ icon: Icon, label, tone }) => (
            <span
              key={label}
              className="flex items-center gap-2 text-sm font-medium text-muted-foreground"
            >
              <Icon className={`size-5 ${tone}`} aria-hidden />
              {label}
            </span>
          ))}
        </div>
      </main>

      <footer className="mx-auto w-full max-w-5xl px-6 py-8 text-center text-xs text-muted-foreground">
        Demo build · sample data only
      </footer>
    </div>
  );
}
