"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Inbox, Mic, Plug, ScrollText } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/inbox", label: "Inbox", icon: Inbox },
  { href: "/settings/voice", label: "Brand voice", icon: Mic },
  { href: "/settings/channels", label: "Channels", icon: Plug },
  // Dev-only observability page; NODE_ENV is inlined at build time so this
  // item disappears entirely from production bundles.
  ...(process.env.NODE_ENV === "development"
    ? [{ href: "/dev/logs", label: "Dev logs", icon: ScrollText }]
    : []),
];

export function SidebarNav() {
  const pathname = usePathname();

  return (
    <nav className="space-y-1">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active =
          pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
