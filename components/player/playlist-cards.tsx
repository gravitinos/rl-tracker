import Link from "next/link";
import { Lift } from "@/components/motion";
import { RankBadge } from "@/components/rank-badge";
import { formatStat, type PlaylistSummary } from "@/lib/analytics";
import { rankName } from "@/lib/domain";
import { ROUTES, tierShort } from "@/lib/ui";
import { cn } from "@/lib/utils";

export function PlaylistCards({ playerKey, playlists }: { playerKey: string; playlists: PlaylistSummary[] }) {
  const ranked = playlists.filter((p) => p.group !== "casual");
  const casual = playlists.filter((p) => p.group === "casual");
  return (
    <div className="flex flex-col gap-3">
      <div className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 min-[480px]:mx-0 min-[480px]:grid min-[480px]:grid-cols-2 min-[480px]:overflow-visible min-[480px]:px-0 lg:grid-cols-4">
        {ranked.map((p) => (
          <Lift key={p.playlist} className="w-64 shrink-0 snap-start min-[480px]:w-auto">
            <Link
              href={ROUTES.playlist(playerKey, p.playlist)}
              className="glass flex h-full items-center gap-3 rounded-2xl p-4 transition-colors hover:border-white/16"
            >
              <RankBadge rank={p.currentRank} size={44} />
              <div className="min-w-0 flex-1">
                <div className="font-display text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">{p.short}</div>
                <div className="truncate text-sm font-semibold">{p.currentRank ? rankName(p.currentRank) : "Unranked"}</div>
                <div className="mt-0.5 truncate text-xs text-faint">
                  {p.wins}–{p.losses} · {formatStat(p.winRate, "rate")}
                  {p.peakRank && p.currentRank && rankName(p.peakRank) !== rankName(p.currentRank) && (
                    <> · peak {tierShort(p.peakRank.tier)}</>
                  )}
                </div>
              </div>
            </Link>
          </Lift>
        ))}
      </div>
      {casual.length > 0 && (
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
          {casual.map((p) => (
            <Link
              key={p.playlist}
              href={ROUTES.playlist(playerKey, p.playlist)}
              className={cn(
                "inline-flex h-8 shrink-0 items-center gap-2 rounded-lg border border-white/8 bg-white/3 px-3 text-xs text-muted-foreground transition-colors hover:text-foreground",
              )}
            >
              {p.label}
              <span className="text-faint tabular-nums">
                {p.wins}–{p.losses}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
