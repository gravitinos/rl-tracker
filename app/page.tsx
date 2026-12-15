import { SwordsIcon } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { PlaystyleRadar, type RadarRow } from "@/components/charts/radar-chart";
import { InfoTip } from "@/components/info-tip";
import { InsightCard } from "@/components/insight-card";
import { Reveal, RevealItem } from "@/components/motion";
import { Eyebrow, Panel } from "@/components/panel";
import { PotetoPhrase } from "@/components/poteto";
import { SearchDialog } from "@/components/shell/search-dialog";
import { MemberCard } from "@/components/squad/member-card";
import { PlaylistLeaders, type PlaylistLeaderboard } from "@/components/squad/playlist-leaders";
import { RankLadder, type LadderRow } from "@/components/squad/rank-ladder";
import { RecentGames } from "@/components/squad/recent-games";
import { SyncSquadButton } from "@/components/sync-actions";
import { PLAYLISTS, rankScore, type PlaylistId } from "@/lib/domain";
import { getSquadOverview, type SquadOverview } from "@/lib/server/service";
import { ROUTES, relativeTime, squadColor } from "@/lib/ui";

export default async function SquadPage() {
  await connection();
  const view = await getSquadOverview();
  const colors = new Map(view.squad.map((c, i) => [c.player.key as string, squadColor(i)]));
  const names = new Map(view.squad.map((c) => [c.player.key as string, c.player.name]));
  const lastSynced = view.squad
    .map((c) => c.player.lastSyncedAt)
    .filter((t): t is string => t !== null)
    .sort()
    .at(-1);

  if (view.squad.length === 0) return <EmptySquad />;

  const leaderboard = [...view.squad].sort(
    (a, b) =>
      (b.headlineRank ? rankScore(b.headlineRank.rank) : -1) - (a.headlineRank ? rankScore(a.headlineRank.rank) : -1),
  );
  const [shown, more] = [view.insights.slice(0, 6), view.insights.slice(6)];

  return (
    <div className="flex flex-col gap-8 sm:gap-10">
      <section className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <Eyebrow>Squad HQ</Eyebrow>
          <h1 className="mt-2 font-display text-4xl font-bold tracking-tight sm:text-5xl">
            The <span className="text-gradient-boost">squad</span>
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
            <span>
              {view.squad.length} players · {view.coverage.label}
            </span>
            <InfoTip label="About the data">
              Built from replays uploaded to ballchasing.com (for example with BakkesMod auto-upload). Numbers count
              synced replays only, never a lifetime total.
            </InfoTip>
          </p>
          {lastSynced && <p className="mt-0.5 text-xs text-faint">Last synced {relativeTime(lastSynced, view.generatedAt)}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SyncSquadButton />
          <SearchDialog variant="cta" />
          <Link
            href={ROUTES.compare()}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/12 bg-white/5 px-4 text-sm font-semibold transition-colors hover:bg-white/10"
          >
            <SwordsIcon className="size-4" />
            Compare
          </Link>
        </div>
      </section>

      <Reveal className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        {leaderboard.map((card, i) => (
          <RevealItem key={card.player.key}>
            <MemberCard card={card} color={colors.get(card.player.key)!} position={i + 1} />
          </RevealItem>
        ))}
      </Reveal>

      {view.insights.length > 0 && (
        <section className="flex flex-col gap-4">
          <SectionTitle title="What the replays say" note="Generated from synced replays, refreshed each sync." />
          <Reveal className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {shown.map((insight) => (
              <RevealItem key={insight.id}>
                <InsightCard insight={insight} playerName={insight.playerKey ? names.get(insight.playerKey) : undefined} />
              </RevealItem>
            ))}
          </Reveal>
          {more.length > 0 && (
            <details className="group">
              <summary className="cursor-pointer list-none text-sm text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
                <span className="group-open:hidden">Show {more.length} more insights</span>
                <span className="hidden group-open:inline">Show fewer</span>
              </summary>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
                {more.map((insight) => (
                  <InsightCard
                    key={insight.id}
                    insight={insight}
                    playerName={insight.playerKey ? names.get(insight.playerKey) : undefined}
                  />
                ))}
              </div>
            </details>
          )}
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-5">
        <Panel
          className="lg:col-span-3"
          title="Playstyle"
          description="Each axis is scaled to the squad's best (100). Tap a name to hide it."
        >
          <PlaystyleRadar series={radarSeries(view, colors)} rows={radarRows(view)} />
        </Panel>
        <Panel className="lg:col-span-2" title="Who's best where" description="Win rate per playlist, across synced replays.">
          <PlaylistLeaders boards={leaderboards(view, colors)} />
        </Panel>
      </div>

      <Panel title="Rank ladder" description="Current rank per ranked playlist, from each member's latest ranked game.">
        <RankLadder rows={ladder(view, colors)} />
      </Panel>

      <Panel title="Recent games" description="Newest first. Games where squad mates faced each other are marked VS.">
        <RecentGames games={view.recentGames.slice(0, 10)} now={view.generatedAt} colors={colors} />
      </Panel>
    </div>
  );
}

function SectionTitle({ title, note }: { title: string; note?: string }) {
  return (
    <div>
      <h2 className="font-display text-xl font-semibold tracking-wide">{title}</h2>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

function radarSeries(view: SquadOverview, colors: Map<string, string>) {
  return view.radar.players.map((p) => ({ id: p.key, name: p.name, color: colors.get(p.key)! }));
}

function radarRows(view: SquadOverview): RadarRow[] {
  return view.radar.axes.map((axis) => {
    const row: RadarRow = { axis: axis.label, description: axis.description };
    for (const p of view.radar.players) row[p.key] = p.values[axis.id];
    return row;
  });
}

function leaderboards(view: SquadOverview, colors: Map<string, string>): PlaylistLeaderboard[] {
  const byPlaylist = new Map<PlaylistId, PlaylistLeaderboard>();
  for (const card of view.squad) {
    for (const p of card.playlists) {
      if (p.group === "casual" || p.winRate === null || p.games < 3) continue;
      const board = byPlaylist.get(p.playlist) ?? { playlist: p.playlist, label: p.short, bars: [] };
      board.bars.push({ id: card.player.key, label: card.player.name, winRate: p.winRate, games: p.games, color: colors.get(card.player.key)! });
      byPlaylist.set(p.playlist, board);
    }
  }
  return [...byPlaylist.values()]
    .sort((a, b) => b.bars.length - a.bars.length || PLAYLISTS[a.playlist as PlaylistId].order - PLAYLISTS[b.playlist as PlaylistId].order)
    .map((b) => ({ ...b, bars: b.bars.sort((x, y) => y.winRate - x.winRate) }));
}

function ladder(view: SquadOverview, colors: Map<string, string>): LadderRow[] {
  const rows = new Map<PlaylistId, LadderRow>();
  for (const card of view.squad) {
    for (const p of card.playlists) {
      if (!p.currentRank || p.group !== "ranked") continue;
      const row = rows.get(p.playlist) ?? { playlist: p.playlist, label: p.short, members: [] };
      row.members.push({ key: card.player.key, name: card.player.name, color: colors.get(card.player.key)!, rank: p.currentRank });
      rows.set(p.playlist, row);
    }
  }
  return [...rows.values()].sort((a, b) => PLAYLISTS[a.playlist].order - PLAYLISTS[b.playlist].order);
}

function EmptySquad() {
  return (
    <section className="glass mx-auto mt-6 flex max-w-xl flex-col items-center rounded-3xl px-6 py-14 text-center">
      <Eyebrow>Squad HQ</Eyebrow>
      <h1 className="mt-3 font-display text-3xl font-bold">No one here yet</h1>
      <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
        Search for yourself and your friends by in-game name. Anyone with replays on ballchasing.com can be added.
      </p>
      <div className="mt-6">
        <SearchDialog variant="cta" />
      </div>
      <p className="mt-8 text-xs text-faint italic">
        <PotetoPhrase id="buildThingsOnlyYouCan" /> · <PotetoPhrase id="believeInUBigDawg" />
      </p>
    </section>
  );
}
