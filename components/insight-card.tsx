import { FlameIcon, ShieldIcon, TrendingDownIcon, TrendingUpIcon, TriangleAlertIcon, ZapIcon, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { PotetoPhrase } from "@/components/poteto";
import type { Insight, InsightKind } from "@/lib/domain";
import { ROUTES } from "@/lib/ui";
import { cn } from "@/lib/utils";

const ICONS: Record<InsightKind, LucideIcon> = {
  tilt: TriangleAlertIcon,
  "session-decay": TrendingDownIcon,
  "best-playlist": ZapIcon,
  "trend-up": TrendingUpIcon,
  "trend-down": TrendingDownIcon,
  "saves-leader": ShieldIcon,
  clutch: ZapIcon,
  carry: FlameIcon,
  streak: FlameIcon,
};

const TONE = {
  good: { ring: "border-win/20", icon: "text-win bg-win/10", glow: "bg-win/10" },
  bad: { ring: "border-loss/20", icon: "text-loss bg-loss/10", glow: "bg-loss/10" },
  neutral: { ring: "border-white/8", icon: "text-blue-soft bg-blue-team/10", glow: "bg-blue-team/10" },
} as const;

export function InsightCard({ insight, playerName }: { insight: Insight; playerName?: string }) {
  const Icon = ICONS[insight.kind];
  const tone = TONE[insight.tone];
  return (
    <article className={cn("glass relative flex h-full flex-col overflow-hidden rounded-2xl p-4", tone.ring)}>
      <div className={cn("pointer-events-none absolute -top-12 -left-12 size-32 rounded-full blur-2xl", tone.glow)} />
      <div className="relative flex items-start gap-3">
        <span className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-xl", tone.icon)}>
          <Icon className="size-4.5" />
          <span className="sr-only">{insight.tone === "bad" ? "Warning" : insight.tone === "good" ? "Good sign" : "Note"}</span>
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display font-semibold tracking-wide">{insight.title}</h3>
          {playerName && insight.playerKey && (
            <Link href={ROUTES.player(insight.playerKey)} className="text-xs text-muted-foreground hover:text-foreground">
              {playerName}
            </Link>
          )}
        </div>
        {insight.metric && (
          <span className="font-display text-xl font-bold text-foreground tabular-nums">{insight.metric}</span>
        )}
      </div>
      <p className="relative mt-3 text-sm leading-relaxed text-muted-foreground">{insight.body}</p>
      {insight.phrase && (
        <p className="relative mt-auto pt-3 text-xs text-faint italic">
          <PotetoPhrase id={insight.phrase} />
        </p>
      )}
    </article>
  );
}
