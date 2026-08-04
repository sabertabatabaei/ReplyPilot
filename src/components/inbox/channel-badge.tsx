import { Star, Camera, MessageCircle, Send } from "lucide-react";
import { cn } from "@/lib/utils";
import { CHANNEL_LABELS, type Channel } from "@/lib/types";

const CHANNEL_STYLES: Record<
  Channel,
  { icon: typeof Star; className: string }
> = {
  google: {
    icon: Star,
    className:
      "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-400/20",
  },
  instagram: {
    icon: Camera,
    className:
      "bg-pink-50 text-pink-700 ring-pink-600/20 dark:bg-pink-500/10 dark:text-pink-400 dark:ring-pink-400/20",
  },
  whatsapp: {
    icon: MessageCircle,
    className:
      "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-400/20",
  },
  telegram: {
    icon: Send,
    className:
      "bg-sky-50 text-sky-700 ring-sky-600/20 dark:bg-sky-500/10 dark:text-sky-400 dark:ring-sky-400/20",
  },
};

export function ChannelBadge({
  channel,
  showLabel = true,
  className,
}: {
  channel: Channel;
  showLabel?: boolean;
  className?: string;
}) {
  const { icon: Icon, className: tone } = CHANNEL_STYLES[channel];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        tone,
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {showLabel && CHANNEL_LABELS[channel]}
    </span>
  );
}
