import { InboxView } from "@/components/inbox/inbox-view";
import { mockMessages } from "@/lib/mock/messages";

export const metadata = {
  title: "Inbox · ReplyPilot",
};

export default function InboxPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Inbox</h1>
        <p className="text-sm text-muted-foreground">
          Every review and message from all your channels in one place.
        </p>
      </div>
      <InboxView messages={mockMessages} />
    </div>
  );
}
