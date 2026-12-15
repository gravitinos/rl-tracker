import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { PlaystyleRadar, type RadarRow } from "@/components/charts/radar-chart";
import { MirrorBars, type MirrorRow } from "@/components/mirror-bars";
import { Eyebrow, Panel } from "@/components/panel";
import { PlatformChip } from "@/components/platform-chip";
import { PlayerAvatar } from "@/components/player-avatar";
import { RankBadge } from "@/components/rank-badge";
import { formatStat, type PlaylistSummary } from "@/lib/analytics";
import { PLAYLISTS, rankName, rankScore, type PlaylistId, type Rank } from "@/lib/domain";
import { getComparison, getSquadOverview, type ComparisonView, type SquadMemberCard } from "@/lib/server/service";
import { ROUTES, TEAM_COLORS, rankShort } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { headline, orNotFound } from "@/lib/view-shaping";

export const metadata: Metadata = { title: "Head to head" };

function param(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

export default async function ComparePage({ searchParams }: PageProps<"/compare">) {
  await connection();
  const query = await searchParams;
  const a = param(query.a);
  const b = param(query.b);
  const squad = await getSquadOverview();
  const view = a && b && a !== b ? await orNotFound(() => getComparison(a, b)) : null;
  const cards = new Map(squad.squad.map((c) => [c.player.key as string, c]));

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <div>
        <Eyebrow>Head to head</Eyebrow>
        <h1 className="mt-2 font-display text-4xl font-bold tracking-tight">
          <span className="text-boost">Orange</span> <span className="text-faint">vs</span>{" "}
          <span className="text-blue-soft">Blue</span>
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Pick two squad members. Everything is across synced replays.
        </p>
      </div>

      <Pickers squad={squad.squad} a={a} b={b} />

      {view ? (
        <Comparison view={view} cardA={cards.get(view.a.key)} cardB={cards.get(view.b.key)} />
      ) : (
        <div className="glass rounded-2xl px-6 py-14 text-center text-sm text-muted-foreground">
          {a && b && a === b
            ? "Pick two different players."
            : a && b
              ? "One of those players is not in the squad any more. Pick again above."
              : "Choose one player for each corner to see the matchup."}
        </div>
      )}
    </div>
  );
}

function Pickers({ squad, a, b }: { squad: SquadMemberCard[]; a?: string; b?: string }) {
  const corners = [
    { side: "a" as const, label: "Orange corner", color: TEAM_COLORS.orange, current: a, other: b },
    { side: "b" as const, label: "Blue corner", color: TEAM_COLORS.blue, current: b, other: a },
  ];
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {corners.map((corner) => (
        <div key={corner.side} className="glass min-w-0 rounded-2xl p-3 sm:p-4">
          <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <span className="size-2 rounded-full" style={{ background: corner.color }} />
            {corner.label}
          </div>
          <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5 md:flex-wrap md:overflow-visible">
            {squad.map((card) => {
              const key = card.player.key as string;
              const active = key === corner.current;
              const taken = key === corner.other;
              const href = corner.side === "a" ? ROUTES.compare(key, b) : ROUTES.compare(a, key);
              return (
                <Link
                  key={key}
                  href={href}
                  aria-current={active ? "true" : undefined}
                  aria-disabled={taken}
                  tabIndex={taken ? -1 : undefined}
                  className={cn(
                    "inline-flex h-9 shrink-0 items-center gap-2 rounded-xl border px-3 text-sm transition-colors",
                    active ? "border-transparent text-foreground" : "border-white/8 bg-white/3 text-muted-foreground hover:text-foreground",
                    taken && "pointer-events-none opacity-35",
                  )}
                  style={active ? { background: `${corner.color}26`, boxShadow: `inset 0 0 0 1px ${corner.color}88` } : undefined}
                >
                  {card.player.name}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function Comparison({ view, cardA, cardB }: { view: ComparisonView; cardA?: SquadMemberCard; cardB?: SquadMemberCard }) {
  const { a, b, summaries, comparison } = view;
  const h2h = comparison.headToHead;
  const radarRows: RadarRow[] = view.radar.axes.map((axis) => {
    const row: RadarRow = { axis: axis.label, description: axis.description };
    for (const p of view.radar.players) row[p.key] = p.values[axis.id];
    return row;
  });
  const statRows: MirrorRow[] = comparison.rows.map((r) => ({
    id: r.id,
    label: r.label,
    left: r.a,
    right: r.b,
    leftText: formatStat(r.a, r.format),
    rightText: formatStat(r.b, r.format),
    better: r.better === "a" ? "left" : r.better === "b" ? "right" : r.better,
  }));
  const edges = comparison.rows.reduce((n, r) => ({ a: n.a + (r.better === "a" ? 1 : 0), b: n.b + (r.better === "b" ? 1 : 0) }), { a: 0, b: 0 });

  return (
    <>
      <section className="glass relative overflow-hidden rounded-3xl p-5 sm:p-7">
        <div className="pointer-events-none absolute -top-24 -left-24 size-72 rounded-full bg-boost/20 blur-3xl" />
        <div className="pointer-events-none absolute -right-24 -bottom-24 size-72 rounded-full bg-blue-team/20 blur-3xl" />
        <div className="relative grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
          <Corner card={cardA} name={a.name} platform={a.platform} playerKey={a.key} color={TEAM_COLORS.orange} games={summaries.a.games} winRate={summaries.a.winRate} />
          <div className="flex flex-col items-center">
            <span className="font-display text-2xl font-bold text-faint sm:text-3xl">VS</span>
            <span className="mt-1 text-[11px] text-faint tabular-nums">
              {edges.a}–{edges.b} stats
            </span>
          </div>
          <Corner card={cardB} name={b.name} platform={b.platform} playerKey={b.key} color={TEAM_COLORS.blue} games={summaries.b.games} winRate={summaries.b.winRate} align="right" />
        </div>
        <div className="relative mt-6 grid grid-cols-2 gap-3 border-t border-white/8 pt-5">
          <div className="text-center">
            <div className="text-xs text-muted-foreground">Together</div>
            <div className="mt-1 font-display text-2xl font-bold tabular-nums sm:text-3xl">
              {h2h.together.games > 0 ? `${h2h.together.wins}–${h2h.together.losses}` : "–"}
            </div>
            <div className="text-[11px] text-faint">
              {h2h.together.games > 0 ? `${formatStat(h2h.together.winRate, "rate")} win rate as teammates` : "No shared games synced"}
            </div>
          </div>
          <div className="text-center">
            <div className="text-xs text-muted-foreground">Against each other</div>
            <div className="mt-1 font-display text-2xl font-bold tabular-nums sm:text-3xl">
              {h2h.against.games > 0 ? (
                <>
                  <span className="text-boost">{h2h.against.aWins}</span>
                  <span className="text-faint">–</span>
                  <span className="text-blue-soft">{h2h.against.bWins}</span>
                </>
              ) : (
                "–"
              )}
            </div>
            <div className="text-[11px] text-faint">
              {h2h.against.games > 0 ? `${h2h.against.games} games, ${a.name.split(" ")[0]} first` : "Never faced each other"}
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-5">
        <Panel
          className="flex flex-col lg:col-span-2"
          bodyClassName="flex flex-1 flex-col justify-center"
          title="Playstyle"
          description="Scaled to the squad's best on each axis (100)."
        >
          <PlaystyleRadar
            toggleable={false}
            height={360}
            rows={radarRows}
            series={[
              { id: a.key, name: a.name, color: TEAM_COLORS.orange },
              { id: b.key, name: b.name, color: TEAM_COLORS.blue },
            ]}
          />
        </Panel>
        <Panel className="lg:col-span-3" title="Stat by stat" description="The better side is lit. Per-game stats use games with full stats.">
          <MirrorBars rows={statRows} leftColor={TEAM_COLORS.orange} rightColor={TEAM_COLORS.blue} />
        </Panel>
      </div>

      {cardA && cardB && <RankCompare a={cardA.playlists} b={cardB.playlists} />}

      <p className="text-xs text-faint">
        {a.name}: {view.coverage.a.label}. {b.name}: {view.coverage.b.label}.
      </p>
    </>
  );
}

function Corner({
  card,
  name,
  platform,
  playerKey,
  color,
  games,
  winRate,
  align = "left",
}: {
  card?: SquadMemberCard;
  name: string;
  platform: SquadMemberCard["player"]["platform"];
  playerKey: string;
  color: string;
  games: number;
  winRate: number | null;
  align?: "left" | "right";
}) {
  const top = card ? headline(card.playlists) : null;
  return (
    <Link
      href={ROUTES.player(playerKey)}
      className={cn("group flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:gap-4", align === "right" && "items-end text-right sm:flex-row-reverse")}
    >
      <PlayerAvatar name={name} color={color} size="lg" className="size-12 text-base sm:size-16 sm:text-xl" />
      <div className="min-w-0">
        <div className="line-clamp-2 font-display text-base leading-tight font-bold break-words group-hover:underline sm:text-2xl">{name}</div>
        <div className={cn("mt-1 flex items-center gap-1.5", align === "right" && "justify-end")}>
          <PlatformChip platform={platform} />
          {top?.currentRank && <RankBadge rank={top.currentRank} size={18} />}
        </div>
        <div className="mt-1 text-[11px] text-muted-foreground tabular-nums">
          {formatStat(winRate, "rate")} · {games} games
        </div>
      </div>
    </Link>
  );
}

function RankCompare({ a, b }: { a: PlaylistSummary[]; b: PlaylistSummary[] }) {
  const ids = [...new Set([...a, ...b].filter((p) => p.group !== "casual" && p.currentRank).map((p) => p.playlist))].sort(
    (x, y) => PLAYLISTS[x].order - PLAYLISTS[y].order,
  );
  if (ids.length === 0) return null;
  const find = (list: PlaylistSummary[], id: PlaylistId) => list.find((p) => p.playlist === id)?.currentRank ?? null;
  return (
    <Panel title="Ranks by playlist" description="Current rank in each ranked playlist either player has synced games in.">
      <ul className="flex flex-col divide-y divide-white/6">
        {ids.map((id) => {
          const ra = find(a, id);
          const rb = find(b, id);
          const sa = ra ? rankScore(ra) : -1;
          const sb = rb ? rankScore(rb) : -1;
          return (
            <li key={id} className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 py-3 first:pt-0 last:pb-0">
              <div className={cn("flex min-w-0 items-center gap-2", sa < sb && "opacity-45")}>
                <RankBadge rank={ra} size={30} />
                <RankText rank={ra} />
              </div>
              <span className="w-14 text-center font-display text-sm font-semibold text-muted-foreground">{PLAYLISTS[id].short}</span>
              <div className={cn("flex min-w-0 flex-row-reverse items-center gap-2 text-right", sb < sa && "opacity-45")}>
                <RankBadge rank={rb} size={30} />
                <RankText rank={rb} />
              </div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function RankText({ rank }: { rank: Rank | null }) {
  if (!rank) return <span className="text-sm text-faint">No games</span>;
  return (
    <span className="truncate text-sm">
      <span className="sm:hidden">{rankShort(rank)}</span>
      <span className="hidden sm:inline">{rankName(rank)}</span>
    </span>
  );
}
