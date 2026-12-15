import { ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import { RankBadge } from "@/components/rank-badge";
import { PLAYLISTS, rankName } from "@/lib/domain";
import type { MatchRow } from "@/lib/server/service";
import { ROUTES, formatDateTime } from "@/lib/ui";
import { cn } from "@/lib/utils";

/** Recent matches: a table on wide screens, stacked rows on phones. */
export function MatchList({ rows, showPlaylist = true }: { rows: MatchRow[]; showPlaylist?: boolean }) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">No games synced yet.</p>;
  return (
    <div className="-mx-2">
      <div className="hidden grid-cols-[3rem_minmax(0,1.6fr)_4.5rem_3.5rem_repeat(4,2.25rem)_minmax(0,1fr)_1rem] gap-3 px-2 pb-2 text-[11px] text-faint md:grid">
        <span>Result</span>
        <span>{showPlaylist ? "Playlist" : "Played"}</span>
        <span>Rank</span>
        <span className="text-right">Score</span>
        <span className="text-right" title="Goals">G</span>
        <span className="text-right" title="Assists">A</span>
        <span className="text-right" title="Saves">S</span>
        <span className="text-right" title="Shots">Sh</span>
        <span>With / vs squad</span>
        <span />
      </div>
      <ul>
        {rows.map((m) => {
          const full = m.statsSource === "detail";
          const stat = (n: number) => (full ? n : "–");
          return (
            <li key={m.replayId}>
              <Link
                href={ROUTES.match(m.replayId)}
                className="group grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-xl px-2 py-2.5 transition-colors hover:bg-white/4 md:grid-cols-[3rem_minmax(0,1.6fr)_4.5rem_3.5rem_repeat(4,2.25rem)_minmax(0,1fr)_1rem]"
              >
                <span
                  className={cn(
                    "row-span-2 flex h-10 w-12 flex-col items-center justify-center rounded-lg font-display leading-none md:row-span-1",
                    m.result === "win" ? "bg-win/12 text-win" : "bg-loss/12 text-loss",
                  )}
                >
                  <span className="text-xs font-bold">{m.result === "win" ? "WIN" : "LOSS"}</span>
                  <span className="mt-0.5 text-[11px] text-foreground/80 tabular-nums">
                    {m.teamGoals}–{m.opponentGoals}
                    {m.overtime && <span className="ml-0.5 text-boost-soft">OT</span>}
                  </span>
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">
                    {showPlaylist ? PLAYLISTS[m.playlist].label : formatDateTime(m.playedAt)}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {showPlaylist ? formatDateTime(m.playedAt) : `${Math.round(m.durationSeconds / 60)} min`}
                    {m.core.mvp && <span className="ml-1.5 font-display text-[10px] font-bold text-boost-soft">MVP</span>}
                  </span>
                </span>
                <span className="hidden items-center gap-1.5 md:flex" title={m.rank ? rankName(m.rank) : "Unranked"}>
                  {m.rank ? <RankBadge rank={m.rank} size={20} /> : <span className="text-xs text-faint">–</span>}
                </span>
                <span className="text-right font-display text-base font-semibold tabular-nums md:text-sm">
                  {m.core.score}
                  <span className="ml-1 text-[10px] font-normal text-faint md:hidden">pts</span>
                </span>
                {[m.core.goals, m.core.assists, m.core.saves, m.core.shots].map((n, i) => (
                  <span key={i} className="hidden text-right text-sm text-muted-foreground tabular-nums md:block">
                    {stat(n)}
                  </span>
                ))}
                <span className="col-start-2 col-end-4 flex min-w-0 flex-wrap gap-x-2 text-xs text-muted-foreground md:col-auto">
                  <span className="md:hidden tabular-nums">
                    {full ? `${m.core.goals}G ${m.core.assists}A ${m.core.saves}S` : "Full stats pending"}
                  </span>
                  {m.squadTeammates.length > 0 && <span className="truncate">with {m.squadTeammates.map((s) => s.name).join(", ")}</span>}
                  {m.squadOpponents.length > 0 && (
                    <span className="truncate text-blue-soft">vs {m.squadOpponents.map((s) => s.name).join(", ")}</span>
                  )}
                </span>
                <ChevronRightIcon className="hidden size-4 text-faint group-hover:text-foreground md:block" />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
