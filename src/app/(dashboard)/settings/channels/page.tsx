import { Plug } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { ChannelBadge } from "@/components/inbox/channel-badge";
import { CHANNELS } from "@/lib/types";

export const metadata = {
  title: "Channels · ReplyPilot",
};

export default function ChannelsSettingsPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Channels</h1>
        <p className="text-sm text-muted-foreground">
          Connect the places your customers reach you.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {CHANNELS.map((c) => (
          <Card key={c}>
            <CardContent className="flex flex-col items-start gap-3 py-6">
              <ChannelBadge channel={c} />
              <span className="text-xs text-muted-foreground">
                Not connected
              </span>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
          <Plug className="size-7 text-muted-foreground" aria-hidden />
          <p className="text-sm text-muted-foreground">
            Live connections (Google, Instagram, WhatsApp, Telegram) arrive in Step 3.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
