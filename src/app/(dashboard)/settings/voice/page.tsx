import { VoiceForm } from "@/components/settings/voice-form";
import { getVoiceProfile } from "@/lib/data/voice";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Brand voice · ReplyPilot",
};

export default async function VoiceSettingsPage() {
  const profile = await getVoiceProfile();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Brand voice</h1>
        <p className="text-sm text-muted-foreground">
          Teach ReplyPilot how your brand sounds so every reply feels like you.
        </p>
      </div>
      <VoiceForm initial={profile} />
    </div>
  );
}
