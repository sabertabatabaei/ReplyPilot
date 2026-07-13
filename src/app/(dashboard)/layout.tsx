import Link from "next/link";
import { Bot } from "lucide-react";
import { SidebarNav } from "@/components/dashboard/sidebar-nav";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-64 shrink-0 flex-col border-r bg-card px-4 py-5 md:flex">
        <Link
          href="/"
          className="mb-6 flex items-center gap-2 px-2 text-lg font-semibold"
        >
          <Bot className="size-5 text-primary" aria-hidden />
          ReplyPilot
        </Link>
        <SidebarNav />
        <div className="mt-auto rounded-md bg-muted/50 p-3 text-xs text-muted-foreground">
          Demo mode — sample data. AI &amp; live channels arrive in later steps.
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-2 border-b bg-card px-5 md:hidden">
          <Bot className="size-5 text-primary" aria-hidden />
          <span className="font-semibold">ReplyPilot</span>
        </header>
        <main className="flex-1 px-5 py-6 md:px-8">{children}</main>
      </div>
    </div>
  );
}
