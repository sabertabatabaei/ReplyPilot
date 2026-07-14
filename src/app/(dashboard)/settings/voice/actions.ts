"use server";

import { revalidatePath } from "next/cache";
import { saveVoiceProfile } from "@/lib/data/voice";
import { log } from "@/lib/logger";
import type { BrandVoiceProfile } from "@/lib/types";

export interface SaveVoiceResult {
  ok: boolean;
  error?: string;
}

export async function saveVoiceAction(
  profile: BrandVoiceProfile,
): Promise<SaveVoiceResult> {
  // Basic input hygiene — hard caps so nothing unbounded reaches the DB.
  const clean: BrandVoiceProfile = {
    toneDescription: profile.toneDescription.trim().slice(0, 2000),
    sampleReplies: (profile.sampleReplies ?? [])
      .map((s) => s.trim().slice(0, 2000))
      .slice(0, 3),
    language: (profile.language || "en").trim().slice(0, 10),
    signature: profile.signature.trim().slice(0, 200),
    doNotSay: (profile.doNotSay ?? [])
      .map((s) => s.trim().slice(0, 100))
      .filter(Boolean)
      .slice(0, 50),
  };

  try {
    await saveVoiceProfile(clean);
    revalidatePath("/settings/voice");
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await log("error", "settings.voice.save", message, {
      stack: err instanceof Error ? err.stack : undefined,
    });
    return { ok: false, error: "Could not save your brand voice. Please try again." };
  }
}
