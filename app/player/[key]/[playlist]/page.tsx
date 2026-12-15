import { ArrowLeftIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { RankHistoryChart } from "@/components/charts/rank-history-chart";
import { FormChart, PerGameChart, ScoreHistogram } from "@/components/charts/trend-charts";
import { InfoTip } from "@/components/info-tip";
import { Panel } from "@/components/panel";
import { MatchList } from "@/components/player/match-list";
import { PlayerHeader } from "@/components/player/player-header";
import { SessionList } from "@/components/player/session-list";
import { StatsGrid } from "@/components/player/stats-grid";
import { RankBadge } from "@/components/rank-badge";
import { isPlaylistId, PLAYLISTS, rankName } from "@/lib/domain";
import { getPlaylistOverview } from "@/lib/server/service";
import { ROUTES, decodeSegment } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { orNotFound, rankChartSeries } from "@/lib/view-shaping";

async function load(params: PageProps<"/player/[key]/[playlist]">["params"]) {
  const { key, playlist } = await params;
  if (!isPlaylistId(playlist)) return null;
  return orNotFound(() => getPlaylistOverview(decodeSegment(key), playlist));
}

export async function generateMetadata({ params }: PageProps<"/player/[key]/[playlist]">): Promise<Metadata> {
  const view = await load(params);
  return { title: view ? `${view.player.name} · ${view.playlist.short}` : "Not found" };
}

export default async function PlaylistPage({ params }: PageProps<"/player/[key]/[playlist]">) {
  await connection();
  const view = await load(params);
  if (!view) notFound();
  const { player, playlist, playlistSummary: ps, summary } = view;

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <PlayerHeader
        player={player}
        coverage={view.coverage}
        now={view.generatedAt}
        rank={ps?.currentRank ?? null}
        rankCaption={ps?.currentRank ? rankName(ps.currentRank) : "Unranked"}
        title={playlist.label}
        eyebrow={
          <Link
            href={ROUTES.player(player.key)}
            className="mb-1 inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeftIcon className="size-3.5" />
            {player.name}
          </Link>
        }
        chips={
          ps?.streak &&
          ps.streak.count >= 2 && (
            <span
              className={cn(
                "inline-flex h-5 items-center rounded-md px-1.5 font-display text-[10px] font-bold tracking-wider",
                ps.streak.result === "win" ? "bg-win/12 text-win" : "bg-loss/12 text-loss",
              )}
            >
              {ps.streak.count} {ps.streak.result === "win" ? "WIN" : "LOSS"} STREAK
            </span>
          )
        }
      />

      {!ps ? (
        <Panel>
          <p className="py-8 text-center text-sm text-muted-foreground">
            No {PLAYLISTS[playlist.id].label} games synced for {player.name} yet.
          </p>
        </Panel>
      ) : (
        <>
          {playlist.group !== "casual" && (
            <Panel
              title={
                <span className="inline-flex items-center gap-1">
                  Rank timeline
                  <InfoTip label="Why ranks, not MMR">
                    ballchasing.com records each replay&apos;s rank (tier and division), not MMR, so the line steps through
                    divisions.
                  </InfoTip>
                </span>
              }
              description={
                ps.peakRank ? (
                  <span className="inline-flex items-center gap-1.5">
                    Peak across synced replays: <RankBadge rank={ps.peakRank} size={14} /> {rankName(ps.peakRank)}
                  </span>
                ) : (
                  "Rank recorded in each ranked replay."
                )
              }
            >
              <RankHistoryChart series={view.rankSeries ? rankChartSeries([view.rankSeries]) : []} height={260} />
            </Panel>
          )}

          <StatsGrid summary={summary} />

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Form" description={`Win rate over the last 10 ${playlist.short} games, game by game.`}>
              <FormChart points={view.form} />
            </Panel>
            <Panel title="Goals and saves" description="Rolling 10-game average, games with full stats only.">
              <PerGameChart points={view.form} />
            </Panel>
          </div>

          <div className="grid gap-4 lg:grid-cols-5">
            <Panel className="lg:col-span-3" title="Score distribution" description="Games by in-game score, in buckets of 100.">
              <ScoreHistogram buckets={view.scoreDistribution} />
            </Panel>
            <Panel className="lg:col-span-2" title="Sessions" description="Newest first.">
              <SessionList sessions={view.sessions.slice(-6)} />
            </Panel>
          </div>

          <Panel
            title="Matches"
            description={`Latest ${Math.min(30, view.recentMatches.length)} of ${view.coverage.games} ${playlist.short} games.`}
          >
            <MatchList rows={view.recentMatches.slice(0, 30)} showPlaylist={false} />
          </Panel>
        </>
      )}
    </div>
  );
}
