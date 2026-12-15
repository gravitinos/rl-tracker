import { ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import { FormStrip } from "@/components/form-strip";
import { Lift } from "@/components/motion";
import { PlatformChip } from "@/components/platform-chip";
import { PlayerAvatar } from "@/components/player-avatar";
import { RankBadge } from "@/components/rank-badge";
import { formatStat } from "@/lib/analytics";
import { rankName } from "@/lib/domain";
import type { SquadMemberCard } from "@/lib/server/service";
import { ROUTES } from "@/lib/ui";
import { cn } from "@/lib/utils";

export function MemberCard({ card, color, position }: { card: SquadMemberCard; color: string; position: number }) {
  const { player, summary, headlineRank, playlists, form, streak, carry } = card;
  const ranked = playlists.filter((p) => p.group !== "casual" && p.currentRank);
  return (
    <Lift>
      <Link
        href={ROUTES.player(player.key)}
        className="glass group relative flex h-full flex-col gap-4 overflow-hidden rounded-2xl p-4 transition-colors hover:border-white/16 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none sm:p-5"
      >
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-px opacity-70"
          style={{ background: `linear-gradient(90deg, transparent, ${color}, transparent)` }}
        />
        <div className="flex items-start gap-3">
          <PlayerAvatar name={player.name} color={color} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="font-display text-xs font-bold text-faint tabular-nums">#{position}</span>
              <h3 className="truncate font-display text-lg leading-tight font-semibold">{player.name}</h3>
            </div>
            <div className="mt-1 flex items-center gap-2">
              <PlatformChip platform={player.platform} />
              {streak && streak.count >= 3 && (
                <span
                  className={cn(
                    "inline-flex h-5 items-center rounded-md px-1.5 font-display text-[10px] font-bold tracking-wider",
                    streak.result === "win" ? "bg-win/12 text-win" : "bg-loss/12 text-loss",
                  )}
                >
                  {streak.count}
                  {streak.result === "win" ? "W" : "L"} STREAK
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-col items-center">
            <RankBadge rank={headlineRank?.rank ?? null} size={44} />
          </div>
        </div>

        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">
            {headlineRank ? (
              <>
                <span className="font-medium text-foreground">{headlineRank.label}</span> in {headlineRank.short}
              </>
            ) : (
              "No ranked games synced"
            )}
          </div>
          {ranked.length > 0 && (
            <div className="no-scrollbar -mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1">
              {ranked.map((p) => (
                <span
                  key={p.playlist}
                  title={`${p.label}: ${rankName(p.currentRank!)}`}
                  className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-white/8 bg-black/20 pr-2 pl-1 text-xs"
                >
                  <RankBadge rank={p.currentRank} size={16} />
                  <span className="text-muted-foreground">{p.short}</span>
                </span>
              ))}
            </div>
          )}
        </div>

        <dl className="mt-auto grid grid-cols-3 gap-2 border-t border-white/6 pt-3.5">
          <Stat label="Win rate" value={formatStat(summary.winRate, "rate")} />
          <Stat label="Games" value={String(summary.games)} />
          <Stat label="Carry" value={formatStat(carry.value, "multiplier")} />
        </dl>
        <div className="flex items-center justify-between gap-3">
          <FormStrip results={form} />
          <span className="flex items-center gap-0.5 text-xs text-faint transition-colors group-hover:text-foreground">
            Profile <ChevronRightIcon className="size-3.5" />
          </span>
        </div>
      </Link>
    </Lift>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="truncate text-[11px] text-faint">{label}</dt>
      <dd className="font-display text-lg leading-tight font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
