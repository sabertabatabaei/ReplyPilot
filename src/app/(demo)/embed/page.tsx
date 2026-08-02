import type { Metadata } from "next";
import { Suspense } from "react";
import { EmbedDemo } from "@/components/demo/embed-demo";

export const metadata: Metadata = {
  title: "ReplyPilot — Live demo",
  description:
    "Try ReplyPilot: pick a channel and tone, and see an on-brand AI reply generated live.",
  robots: { index: false, follow: false },
};

export default function EmbedDemoPage() {
  return (
    <main className="flex min-h-screen items-start justify-center bg-background px-4 py-8 sm:py-12">
      <Suspense>
        <EmbedDemo />
      </Suspense>
    </main>
  );
}
