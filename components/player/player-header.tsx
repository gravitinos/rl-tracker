import { SwordsIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { InfoTip } from "@/components/info-tip";
import { PlatformChip } from "@/components/platform-chip";
import { PlayerAvatar } from "@/components/player-avatar";
import { RankBadge } from "@/components/rank-badge";
import { RemovePlayerButton, SyncPlayerButton } from "@/components/sync-actions";
import type { Coverage } from "@/lib/analytics";
import type { Rank, SquadPlayer } from "@/lib/domain";
import { ROUTES, TEAM_COLORS, formatDateLong, relativeTime } from "@/lib/ui";

export function PlayerHeader({
  player,
  coverage,
  rank,
  rankCaption,
  now,
  eyebrow,
  title,
  chips,
  allowRemove = false,
}: {
  player: SquadPlayer;
  coverage: Coverage;
  rank: Rank | null;
  rankCaption: ReactNode;
  now: string;
  eyebrow?: ReactNode;
  title?: ReactNode;
  chips?: ReactNode;
  allowRemove?: boolean;
}) {
  return (
    <section className="glass relative overflow-hidden rounded-3xl p-5 sm:p-7">
      <div className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-boost/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 left-1/3 size-64 rounded-full bg-blue-team/10 blur-3xl" />
      <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <PlayerAvatar name={player.name} color={TEAM_COLORS.orange} size="lg" />
          <div className="min-w-0">
            {eyebrow}
            <h1 className="truncate font-display text-3xl leading-tight font-bold tracking-tight sm:text-4xl">{title ?? player.name}</h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <PlatformChip platform={player.platform} />
              <span className="max-w-40 truncate font-mono text-[11px] text-faint" title={player.platformId}>
                {player.platformId}
              </span>
              {chips}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3 md:flex-col md:items-end">
          <div className="flex items-center gap-3 rounded-2xl border border-white/8 bg-black/25 py-2 pr-4 pl-2">
            <RankBadge rank={rank} size={48} />
            <div className="text-sm">
              <div className="font-semibold">{rankCaption}</div>
              <div className="text-xs text-faint">current rank</div>
            </div>
          </div>
        </div>
      </div>
      <div className="relative mt-5 flex flex-col gap-4 border-t border-white/8 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
          <span>
            {coverage.games} replays synced
            {coverage.firstPlayedAt && <> · since {formatDateLong(coverage.firstPlayedAt)}</>} · {coverage.detailedGames} with full
            stats
          </span>
          <InfoTip label="About the data">
            From replays uploaded to ballchasing.com (for example by BakkesMod). Games nobody uploaded are invisible here, so
            every number is across synced replays, not lifetime.
          </InfoTip>
          {player.lastSyncedAt && <span className="text-faint">· synced {relativeTime(player.lastSyncedAt, now)}</span>}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <SyncPlayerButton playerKey={player.key} name={player.name} />
          <Link
            href={ROUTES.compare(player.key)}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/12 bg-white/5 px-4 text-sm font-semibold transition-colors hover:bg-white/10"
          >
            <SwordsIcon className="size-4" />
            Compare
          </Link>
          {allowRemove && <RemovePlayerButton playerKey={player.key} name={player.name} />}
        </div>
      </div>
    </section>
  );
}
