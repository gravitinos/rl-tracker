import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { RankHistoryChart } from "@/components/charts/rank-history-chart";
import { FormChart, PerGameChart, ScoreHistogram, WinRateBars } from "@/components/charts/trend-charts";
import { InfoTip } from "@/components/info-tip";
import { InsightCard } from "@/components/insight-card";
import { Reveal, RevealItem } from "@/components/motion";
import { Panel } from "@/components/panel";
import { MatchList } from "@/components/player/match-list";
import { PlayerHeader } from "@/components/player/player-header";
import { PlaylistCards } from "@/components/player/playlist-cards";
import { SessionList } from "@/components/player/session-list";
import { DeepStats, StatsGrid } from "@/components/player/stats-grid";
import { rankName } from "@/lib/domain";
import { getPlayerOverview } from "@/lib/server/service";
import { decodeSegment } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { headline, orNotFound, playlistWinBars, rankChartSeries } from "@/lib/view-shaping";

export async function generateMetadata({ params }: PageProps<"/player/[key]">): Promise<Metadata> {
  const { key } = await params;
  const view = await orNotFound(() => getPlayerOverview(decodeSegment(key)));
  return { title: view ? view.player.name : "Player not found" };
}

export default async function PlayerPage({ params }: PageProps<"/player/[key]">) {
  await connection();
  const { key } = await params;
  const view = await orNotFound(() => getPlayerOverview(decodeSegment(key)));
  if (!view) notFound();
  const { player, summary, coverage, playlists, streak } = view;
  const top = headline(playlists);

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <PlayerHeader
        player={player}
        coverage={coverage}
        now={view.generatedAt}
        rank={top?.currentRank ?? null}
        rankCaption={top?.currentRank ? `${rankName(top.currentRank)} · ${top.short}` : "Unranked"}
        allowRemove
        chips={
          streak &&
          streak.count >= 2 && (
            <span
              className={cn(
                "inline-flex h-5 items-center rounded-md px-1.5 font-display text-[10px] font-bold tracking-wider",
                streak.result === "win" ? "bg-win/12 text-win" : "bg-loss/12 text-loss",
              )}
            >
              {streak.count} {streak.result === "win" ? "WIN" : "LOSS"} STREAK
            </span>
          )
        }
      />

      {playlists.length > 0 && <PlaylistCards playerKey={player.key} playlists={playlists} />}

      <Panel
        title={
          <span className="inline-flex items-center gap-1">
            Rank history
            <InfoTip label="Why ranks, not MMR">
              ballchasing.com records the rank shown in each replay (tier and division) but not MMR, so this chart steps
              through tiers and divisions instead of a smooth rating.
            </InfoTip>
          </span>
        }
        description="Rank recorded in each ranked replay and at every sync. Tap a playlist to hide it."
      >
        <RankHistoryChart series={rankChartSeries(view.rankHistory)} />
      </Panel>

      <StatsGrid summary={summary} carry={view.carry} />

      {view.insights.length > 0 && (
        <Reveal className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {view.insights.map((insight) => (
            <RevealItem key={insight.id}>
              <InsightCard insight={insight} />
            </RevealItem>
          ))}
        </Reveal>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Form" description="Win rate over the last 10 games, game by game.">
          <FormChart points={view.form} />
        </Panel>
        <Panel title="Goals and saves" description="Rolling 10-game average, games with full stats only.">
          <PerGameChart points={view.form} />
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Panel
          className="lg:col-span-3"
          title="Deep stats"
          description={`Averages from ${summary.detailedGames} of ${summary.games} games with full stats.`}
        >
          <DeepStats summary={summary} />
        </Panel>
        <Panel className="lg:col-span-2" title="Sessions" description="Games less than 45 minutes apart, newest first.">
          <SessionList sessions={view.sessions.slice(-6)} />
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Win rate by playlist" description="Across synced replays; the middle gridline is 50%.">
          <WinRateBars bars={playlistWinBars(playlists)} />
        </Panel>
        <Panel title="Score distribution" description="Games by in-game score, in buckets of 100.">
          <ScoreHistogram buckets={view.scoreDistribution} />
        </Panel>
      </div>

      <Panel title="Recent matches" description={`Latest ${Math.min(20, view.recentMatches.length)} of ${coverage.games} synced.`}>
        <MatchList rows={view.recentMatches.slice(0, 20)} />
      </Panel>
    </div>
  );
}
