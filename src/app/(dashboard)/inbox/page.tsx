import { InboxView } from "@/components/inbox/inbox-view";
import { listMessages } from "@/lib/data/messages";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Inbox · ReplyPilot",
};

export default async function InboxPage() {
  const messages = await listMessages();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Inbox</h1>
        <p className="text-sm text-muted-foreground">
          Every review and message from all your channels in one place.
        </p>
      </div>
      <InboxView messages={messages} />
    </div>
  );
}
