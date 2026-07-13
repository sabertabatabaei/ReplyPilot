// Deterministic "time ago" formatter relative to a fixed reference date so the
// demo renders identically on server and client (no hydration mismatch).
// Once real data arrives this can switch to Date.now().

const REFERENCE_NOW = new Date("2026-07-12T10:00:00Z").getTime();

export function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  const diffMs = Math.max(0, REFERENCE_NOW - then);
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  return `${weeks}w ago`;
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  });
}
