import "server-only";
import { createServiceClient } from "@/lib/supabase/server";
import type { BrandVoiceProfile } from "@/lib/types";

// Brand voice profile access, scoped to the demo business until Step 4 auth.

async function demoBusinessId(): Promise<string> {
  const db = createServiceClient();
  const { data, error } = await db
    .from("businesses")
    .select("id")
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`demoBusinessId: ${error.message}`);
  if (!data) throw new Error("No business found — run `npm run db:seed` first.");
  return data.id;
}

export async function getVoiceProfile(): Promise<BrandVoiceProfile | null> {
  const db = createServiceClient();
  const businessId = await demoBusinessId();
  const { data, error } = await db
    .from("brand_voice_profiles")
    .select("tone_description, sample_replies, language, signature, do_not_say")
    .eq("business_id", businessId)
    .maybeSingle();
  if (error) throw new Error(`getVoiceProfile: ${error.message}`);
  if (!data) return null;
  return {
    toneDescription: data.tone_description,
    sampleReplies: (data.sample_replies as string[]) ?? [],
    language: data.language,
    signature: data.signature,
    doNotSay: data.do_not_say ?? [],
  };
}

export async function saveVoiceProfile(profile: BrandVoiceProfile): Promise<void> {
  const db = createServiceClient();
  const businessId = await demoBusinessId();
  const { error } = await db.from("brand_voice_profiles").upsert(
    {
      business_id: businessId,
      tone_description: profile.toneDescription,
      sample_replies: profile.sampleReplies,
      language: profile.language,
      signature: profile.signature,
      do_not_say: profile.doNotSay,
    },
    { onConflict: "business_id" },
  );
  if (error) throw new Error(`saveVoiceProfile: ${error.message}`);
}
