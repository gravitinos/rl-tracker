import { CalendarIcon, ClockIcon, ExternalLinkIcon, MapIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { MirrorBars, type MirrorRow } from "@/components/mirror-bars";
import { Eyebrow, Panel } from "@/components/panel";
import { RankBadge } from "@/components/rank-badge";
import { formatStat, type StatFormat } from "@/lib/analytics";
import { PLAYLISTS, rankName, type MatchParticipant, type TeamColor } from "@/lib/domain";
import { getMatch, type MatchView } from "@/lib/server/service";
import { ROUTES, TEAM_COLORS, decodeSegment, formatDateTime, formatDuration } from "@/lib/ui";
import { cn } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/match/[id]">): Promise<Metadata> {
  const { id } = await params;
  const view = await getMatch(decodeSegment(id));
  if (!view) return { title: "Match not found" };
  const { blue, orange } = view.match.teams;
  return { title: `${blue.goals}–${orange.goals} · ${PLAYLISTS[view.match.playlist].short} on ${view.match.mapName}` };
}

export default async function MatchPage({ params }: PageProps<"/match/[id]">) {
  await connection();
  const { id } = await params;
  const view = await getMatch(decodeSegment(id));
  if (!view) notFound();
  const { match } = view;
  const winner: TeamColor = match.teams.blue.goals > match.teams.orange.goals ? "blue" : "orange";

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <section className="glass relative overflow-hidden rounded-3xl px-5 py-7 sm:px-8 sm:py-9">
        <div className="pointer-events-none absolute -top-20 -left-20 size-72 rounded-full bg-blue-team/20 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 -bottom-20 size-72 rounded-full bg-boost/20 blur-3xl" />
        <div className="relative flex flex-col items-center gap-6">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Eyebrow>{PLAYLISTS[match.playlist].label}</Eyebrow>
            {match.overtime && (
              <span className="rounded-md bg-boost/15 px-1.5 py-0.5 font-display text-[10px] font-bold tracking-wider text-boost-soft">
                OVERTIME
              </span>
            )}
          </div>
          <div className="grid w-full max-w-2xl grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-8">
            <TeamScore team="blue" goals={match.teams.blue.goals} won={winner === "blue"} />
            <span className="font-display text-2xl text-faint sm:text-4xl">–</span>
            <TeamScore team="orange" goals={match.teams.orange.goals} won={winner === "orange"} />
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <MapIcon className="size-3.5" />
              {match.mapName}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ClockIcon className="size-3.5" />
              {formatDuration(match.durationSeconds)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CalendarIcon className="size-3.5" />
              {formatDateTime(match.playedAt)}
            </span>
            <span>Season {match.season.replace(/^f/, "")}</span>
          </div>
          {view.externalUrl && (
            <a
              href={view.externalUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              View on ballchasing.com <ExternalLinkIcon className="size-3" />
            </a>
          )}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        {(["blue", "orange"] as const).map((team) => (
          <TeamTable key={team} team={team} players={match.teams[team].players} won={winner === team} />
        ))}
      </div>

      <Panel title="Team comparison" description="Blue on the left, orange on the right. The stronger side is lit.">
        <div className="mb-4 flex items-center justify-between text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5 text-blue-soft">
            <span className="size-2 rounded-full" style={{ background: TEAM_COLORS.blue }} /> Blue
          </span>
          <span className="inline-flex items-center gap-1.5 text-boost-soft">
            Orange <span className="size-2 rounded-full" style={{ background: TEAM_COLORS.orange }} />
          </span>
        </div>
        <MirrorBars rows={teamRows(view)} leftColor={TEAM_COLORS.blue} rightColor={TEAM_COLORS.orange} />
      </Panel>
    </div>
  );
}

function TeamScore({ team, goals, won }: { team: TeamColor; goals: number; won: boolean }) {
  const blue = team === "blue";
  return (
    <div className={cn("flex flex-col items-center gap-1", blue ? "sm:items-end" : "sm:items-start")}>
      <span className={cn("font-display text-xs font-bold tracking-[0.2em] uppercase", blue ? "text-blue-soft" : "text-boost-soft")}>
        {team}
        {won && " · win"}
      </span>
      <span
        className={cn("font-display text-6xl leading-none font-bold tabular-nums sm:text-8xl", won ? "text-foreground" : "text-foreground/45")}
        style={won ? { textShadow: `0 0 32px ${blue ? TEAM_COLORS.blue : TEAM_COLORS.orange}aa` } : undefined}
      >
        {goals}
      </span>
    </div>
  );
}

function TeamTable({ team, players, won }: { team: TeamColor; players: MatchParticipant[]; won: boolean }) {
  const color = TEAM_COLORS[team];
  const sorted = [...players].sort((a, b) => b.core.score - a.core.score);
  return (
    <section className="glass overflow-hidden rounded-2xl">
      <header className="flex items-center justify-between border-b border-white/6 px-4 py-3 sm:px-5" style={{ boxShadow: `inset 0 2px 0 ${color}` }}>
        <h2 className="font-display font-semibold tracking-wide capitalize">
          {team} team
        </h2>
        <span className={cn("text-xs font-semibold", won ? "text-win" : "text-muted-foreground")}>{won ? "Winner" : "Defeat"}</span>
      </header>
      <div className="grid grid-cols-[minmax(0,1fr)_2.5rem_repeat(4,1.25rem)] gap-1.5 sm:grid-cols-[minmax(0,1fr)_3rem_repeat(4,1.75rem)] sm:gap-2 px-4 pt-3 pb-1 text-[11px] text-faint sm:px-5">
        <span>Player</span>
        <span className="text-right">Score</span>
        <span className="text-right" title="Goals">G</span>
        <span className="text-right" title="Assists">A</span>
        <span className="text-right" title="Saves">S</span>
        <span className="text-right" title="Shots">Sh</span>
      </div>
      <ul className="px-2 pb-2 sm:px-3">
        {sorted.map((p) => {
          const name = (
            <span className="flex min-w-0 items-center gap-2">
              <RankBadge rank={p.rank} size={24} title={p.rank ? rankName(p.rank) : "Unranked"} />
              <span className="min-w-0">
                <span className={cn("block truncate text-sm", p.inSquad ? "font-semibold text-foreground" : "text-muted-foreground")}>
                  {p.name}
                </span>
                {(p.core.mvp || p.inSquad) && (
                  <span className="flex gap-1.5 font-display text-[9px] font-bold tracking-wider">
                    {p.core.mvp && <span className="text-boost-soft">MVP</span>}
                    {p.inSquad && <span className="text-faint">SQUAD</span>}
                  </span>
                )}
              </span>
            </span>
          );
          return (
            <li
              key={p.key}
              className={cn(
                "grid grid-cols-[minmax(0,1fr)_2.5rem_repeat(4,1.25rem)] items-center gap-1.5 rounded-xl px-2 py-2 sm:grid-cols-[minmax(0,1fr)_3rem_repeat(4,1.75rem)] sm:gap-2",
                p.inSquad && "bg-white/4 ring-1 ring-white/8",
              )}
            >
              {p.inSquad ? (
                <Link href={ROUTES.player(p.key)} className="min-w-0 hover:underline">
                  {name}
                </Link>
              ) : (
                name
              )}
              <span className="text-right font-display font-semibold tabular-nums">{p.core.score}</span>
              {[p.core.goals, p.core.assists, p.core.saves, p.core.shots].map((n, i) => (
                <span key={i} className="text-right text-sm text-muted-foreground tabular-nums">
                  {n}
                </span>
              ))}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

type TeamStat = {
  id: string;
  label: string;
  format: StatFormat;
  /** null: neither side is "better" (e.g. where on the field). */
  higherIsBetter: boolean | null;
  value: (players: MatchParticipant[]) => number | null;
};

const sum = (players: MatchParticipant[], pick: (p: MatchParticipant) => number) => players.reduce((n, p) => n + pick(p), 0);
const avgDeep = (players: MatchParticipant[], pick: (d: NonNullable<MatchParticipant["deep"]>) => number) => {
  const deep = players.flatMap((p) => (p.deep ? [p.deep] : []));
  return deep.length === 0 ? null : deep.reduce((n, d) => n + pick(d), 0) / deep.length;
};

const TEAM_STATS: TeamStat[] = [
  { id: "shots", label: "Shots", format: "integer", higherIsBetter: true, value: (ps) => sum(ps, (p) => p.core.shots) },
  { id: "saves", label: "Saves", format: "integer", higherIsBetter: true, value: (ps) => sum(ps, (p) => p.core.saves) },
  { id: "assists", label: "Assists", format: "integer", higherIsBetter: true, value: (ps) => sum(ps, (p) => p.core.assists) },
  { id: "bpm", label: "Boost used / min", format: "integer", higherIsBetter: true, value: (ps) => avgDeep(ps, (d) => d.boost.bpm) },
  { id: "speed", label: "Avg speed", format: "speed", higherIsBetter: true, value: (ps) => avgDeep(ps, (d) => d.movement.avgSpeed) },
  { id: "supersonic", label: "Supersonic", format: "percent", higherIsBetter: true, value: (ps) => avgDeep(ps, (d) => d.movement.percentSupersonic) },
  { id: "def", label: "Defensive third", format: "percent", higherIsBetter: null, value: (ps) => avgDeep(ps, (d) => d.positioning.percentDefensiveThird) },
  { id: "off", label: "Offensive third", format: "percent", higherIsBetter: null, value: (ps) => avgDeep(ps, (d) => d.positioning.percentOffensiveThird) },
  { id: "demos", label: "Demos", format: "integer", higherIsBetter: true, value: (ps) => (ps.some((p) => p.deep) ? sum(ps, (p) => p.deep?.demo.inflicted ?? 0) : null) },
];

function teamRows(view: MatchView): MirrorRow[] {
  const { blue, orange } = view.match.teams;
  return TEAM_STATS.map((stat) => {
    const left = stat.value(blue.players);
    const right = stat.value(orange.players);
    let better: MirrorRow["better"] = null;
    if (left !== null && right !== null && stat.higherIsBetter !== null) {
      better = left === right ? "tie" : left > right === stat.higherIsBetter ? "left" : "right";
    }
    return { id: stat.id, label: stat.label, left, right, leftText: formatStat(left, stat.format), rightText: formatStat(right, stat.format), better };
  });
}
