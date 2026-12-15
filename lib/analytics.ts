/**
 * Pure analytics over PlayerMatch rows: no I/O, no clock. Every function takes
 * matches in any order and returns chronological (oldest first) series.
 *
 * Units: `*Rate` fields are fractions 0..1, `*Pct` fields are percents 0..100
 * (as ballchasing reports them). Counters that only exist in replay details
 * (goals, assists, saves, shots, deep stats) are averaged over detailed games
 * only, and are null when there are none.
 */
import {
  PLAYLISTS,
  rankName,
  rankScore,
  type Insight,
  type InsightKind,
  type MatchResult,
  type PlayerKey,
  type PlayerMatch,
  type PlaylistGroup,
  type PlaylistId,
  type Rank,
  type RankSnapshot,
} from "./domain";

export const DISPLAY_TIME_ZONE = "America/Chicago";

/** A player's synced matches, the input to squad-level analytics. */
export type PlayerInput = { key: PlayerKey; name: string; matches: readonly PlayerMatch[] };

// ---------------------------------------------------------------------------
// Basics

function chronological(matches: readonly PlayerMatch[]): PlayerMatch[] {
  return [...matches].sort((a, b) => a.playedAt.localeCompare(b.playedAt));
}

function detailed(matches: readonly PlayerMatch[]): PlayerMatch[] {
  return matches.filter((m) => m.statsSource === "detail");
}

function mean(values: readonly number[]): number | null {
  return values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length;
}

function ratio(part: number, whole: number): number | null {
  return whole === 0 ? null : part / whole;
}

function wins(matches: readonly PlayerMatch[]): number {
  return matches.filter((m) => m.result === "win").length;
}

/** Same game seen through two uploads or two squad members: same time, same playlist. */
function gameKey(m: PlayerMatch): string {
  return `${m.playedAt}|${m.playlist}`;
}

// ---------------------------------------------------------------------------
// Coverage: how much the numbers are based on, so the UI can say so.

export type Coverage = {
  games: number;
  /** Games whose full stats were fetched (goals, saves, deep stats). */
  detailedGames: number;
  firstPlayedAt: string | null;
  lastPlayedAt: string | null;
  /** e.g. "84 synced replays, Oct 16 – Dec 14". */
  label: string;
};

export function coverage(matches: readonly PlayerMatch[]): Coverage {
  const sorted = chronological(matches);
  const first = sorted[0]?.playedAt ?? null;
  const last = sorted.at(-1)?.playedAt ?? null;
  const games = sorted.length;
  const noun = games === 1 ? "synced replay" : "synced replays";
  const range = first && last ? `, ${formatDay(first)} – ${formatDay(last)}` : "";
  return {
    games,
    detailedGames: detailed(sorted).length,
    firstPlayedAt: first,
    lastPlayedAt: last,
    label: `${games} ${noun}${range}`,
  };
}

// ---------------------------------------------------------------------------
// Player summary

export type DeepAverages = {
  games: number;
  bpm: number;
  avgBoost: number;
  zeroBoostPct: number;
  avgSpeed: number;
  supersonicPct: number;
  defensiveThirdPct: number;
  neutralThirdPct: number;
  offensiveThirdPct: number;
  behindBallPct: number;
  demosInflictedPerGame: number;
  demosTakenPerGame: number;
};

export type PlayerSummary = {
  games: number;
  wins: number;
  losses: number;
  winRate: number | null;
  mvpRate: number | null;
  avgScore: number | null;
  /** Games with full stats; the denominator of perGame, shootingRate and deep. */
  detailedGames: number;
  perGame: { goals: number | null; assists: number | null; saves: number | null; shots: number | null };
  /** Goals / shots over detailed games. */
  shootingRate: number | null;
  deep: DeepAverages | null;
};

export function summarizePlayer(matches: readonly PlayerMatch[]): PlayerSummary {
  const games = matches.length;
  const won = wins(matches);
  const full = detailed(matches);
  const sum = (pick: (m: PlayerMatch) => number) => full.reduce((n, m) => n + pick(m), 0);
  const perDetailed = (pick: (m: PlayerMatch) => number) => ratio(sum(pick), full.length);
  return {
    games,
    wins: won,
    losses: games - won,
    winRate: ratio(won, games),
    mvpRate: ratio(matches.filter((m) => m.core.mvp).length, games),
    avgScore: mean(matches.map((m) => m.core.score)),
    detailedGames: full.length,
    perGame: {
      goals: perDetailed((m) => m.core.goals),
      assists: perDetailed((m) => m.core.assists),
      saves: perDetailed((m) => m.core.saves),
      shots: perDetailed((m) => m.core.shots),
    },
    shootingRate: ratio(sum((m) => m.core.goals), sum((m) => m.core.shots)),
    deep: deepAverages(matches),
  };
}

function deepAverages(matches: readonly PlayerMatch[]): DeepAverages | null {
  const deep = matches.flatMap((m) => (m.deep ? [m.deep] : []));
  if (deep.length === 0) return null;
  const avg = (pick: (d: (typeof deep)[number]) => number) => deep.reduce((n, d) => n + pick(d), 0) / deep.length;
  return {
    games: deep.length,
    bpm: avg((d) => d.boost.bpm),
    avgBoost: avg((d) => d.boost.avgAmount),
    zeroBoostPct: avg((d) => d.boost.percentZeroBoost),
    avgSpeed: avg((d) => d.movement.avgSpeed),
    supersonicPct: avg((d) => d.movement.percentSupersonic),
    defensiveThirdPct: avg((d) => d.positioning.percentDefensiveThird),
    neutralThirdPct: avg((d) => d.positioning.percentNeutralThird),
    offensiveThirdPct: avg((d) => d.positioning.percentOffensiveThird),
    behindBallPct: avg((d) => d.positioning.percentBehindBall),
    demosInflictedPerGame: avg((d) => d.demo.inflicted),
    demosTakenPerGame: avg((d) => d.demo.taken),
  };
}

// ---------------------------------------------------------------------------
// Streaks, ranks, playlists

export type Streak = { result: MatchResult; count: number };

/** The run of identical results ending at the latest game. */
export function currentStreak(matches: readonly PlayerMatch[]): Streak | null {
  const sorted = chronological(matches);
  const last = sorted.at(-1);
  if (!last) return null;
  let count = 0;
  for (let i = sorted.length - 1; i >= 0 && sorted[i].result === last.result; i--) count++;
  return { result: last.result, count };
}

export type RankPoint = {
  playedAt: string;
  rankScore: number;
  rank: Rank;
  /** e.g. "Champion I · Div 2". */
  label: string;
  source: "match" | "snapshot";
};

function rankPoint(playedAt: string, rank: Rank, source: RankPoint["source"]): RankPoint {
  return { playedAt, rankScore: rankScore(rank), rank, label: rankName(rank), source };
}

function peak(points: readonly RankPoint[]): Rank | null {
  let best: RankPoint | null = null;
  for (const p of points) if (!best || p.rankScore > best.rankScore) best = p;
  return best?.rank ?? null;
}

export type PlaylistSummary = {
  playlist: PlaylistId;
  label: string;
  short: string;
  group: PlaylistGroup;
  games: number;
  wins: number;
  losses: number;
  winRate: number | null;
  /** Rank in the latest ranked game of this playlist. */
  currentRank: Rank | null;
  peakRank: Rank | null;
  /** One point per ranked game. */
  timeline: RankPoint[];
  streak: Streak | null;
  lastPlayedAt: string;
};

/** Per playlist played, in registry order. */
export function summarizePlaylists(matches: readonly PlayerMatch[]): PlaylistSummary[] {
  const byPlaylist = new Map<PlaylistId, PlayerMatch[]>();
  for (const m of chronological(matches)) {
    const list = byPlaylist.get(m.playlist) ?? [];
    list.push(m);
    byPlaylist.set(m.playlist, list);
  }
  return [...byPlaylist.entries()]
    .sort(([a], [b]) => PLAYLISTS[a].order - PLAYLISTS[b].order)
    .map(([playlist, games]) => {
      const meta = PLAYLISTS[playlist];
      const timeline = games.flatMap((m) => (m.rank ? [rankPoint(m.playedAt, m.rank, "match")] : []));
      const won = wins(games);
      return {
        playlist,
        label: meta.label,
        short: meta.short,
        group: meta.group,
        games: games.length,
        wins: won,
        losses: games.length - won,
        winRate: ratio(won, games.length),
        currentRank: timeline.at(-1)?.rank ?? null,
        peakRank: peak(timeline),
        timeline,
        streak: currentStreak(games),
        lastPlayedAt: games.at(-1)!.playedAt,
      };
    });
}

export type RankSeries = { playlist: PlaylistId; label: string; short: string; points: RankPoint[] };

/**
 * Rank over time per playlist, from ranked games plus sync snapshots (which
 * outlive replay retention). Consecutive points with the same rank collapse to
 * the first and last of the run, so the series draws as steps.
 */
export function rankHistory(matches: readonly PlayerMatch[], snapshots: readonly RankSnapshot[]): RankSeries[] {
  const points = new Map<PlaylistId, RankPoint[]>();
  const add = (playlist: PlaylistId, point: RankPoint) => {
    const list = points.get(playlist) ?? [];
    list.push(point);
    points.set(playlist, list);
  };
  for (const m of matches) if (m.rank) add(m.playlist, rankPoint(m.playedAt, m.rank, "match"));
  for (const s of snapshots) {
    for (const [playlist, rank] of Object.entries(s.ranks) as [PlaylistId, Rank][]) {
      add(playlist, rankPoint(s.takenAt, rank, "snapshot"));
    }
  }
  return [...points.entries()]
    .sort(([a], [b]) => PLAYLISTS[a].order - PLAYLISTS[b].order)
    .map(([playlist, list]) => ({
      playlist,
      label: PLAYLISTS[playlist].label,
      short: PLAYLISTS[playlist].short,
      points: collapseRuns(dedupeByTime(list)),
    }));
}

function dedupeByTime(points: RankPoint[]): RankPoint[] {
  const byTime = new Map<string, RankPoint>();
  // Match points win over snapshots taken at the same instant.
  for (const p of points) if (!byTime.has(p.playedAt) || p.source === "match") byTime.set(p.playedAt, p);
  return [...byTime.values()].sort((a, b) => a.playedAt.localeCompare(b.playedAt));
}

function collapseRuns(points: RankPoint[]): RankPoint[] {
  return points.filter((p, i) => {
    const prev = points[i - 1];
    const next = points[i + 1];
    return !prev || !next || prev.rankScore !== p.rankScore || next.rankScore !== p.rankScore;
  });
}

// ---------------------------------------------------------------------------
// Trends

export type FormPoint = {
  /** 1-based game number in the synced window. */
  index: number;
  playedAt: string;
  result: MatchResult;
  score: number;
  /** Over the last `window` games ending here. */
  winRate: number;
  goalsPerGame: number | null;
  savesPerGame: number | null;
};

export function rollingForm(matches: readonly PlayerMatch[], window = 10): FormPoint[] {
  const sorted = chronological(matches);
  return sorted.map((m, i) => {
    const slice = sorted.slice(Math.max(0, i - window + 1), i + 1);
    const full = detailed(slice);
    return {
      index: i + 1,
      playedAt: m.playedAt,
      result: m.result,
      score: m.core.score,
      winRate: wins(slice) / slice.length,
      goalsPerGame: mean(full.map((x) => x.core.goals)),
      savesPerGame: mean(full.map((x) => x.core.saves)),
    };
  });
}

export type ScoreBucket = { from: number; to: number; label: string; count: number };

/** Histogram of in-game score, empty buckets included up to the highest score. */
export function scoreDistribution(matches: readonly PlayerMatch[], bucketSize = 100): ScoreBucket[] {
  if (matches.length === 0) return [];
  const top = Math.max(...matches.map((m) => m.core.score));
  const buckets: ScoreBucket[] = [];
  for (let from = 0; from <= top; from += bucketSize) {
    const to = from + bucketSize - 1;
    buckets.push({ from, to, label: `${from}–${to}`, count: 0 });
  }
  for (const m of matches) buckets[Math.floor(Math.max(0, m.core.score) / bucketSize)].count++;
  return buckets;
}

export type Session = {
  /** Replay id of the session's first game. */
  id: string;
  startedAt: string;
  endedAt: string;
  games: number;
  wins: number;
  losses: number;
  winRate: number;
  results: MatchResult[];
  playlists: PlaylistId[];
  replayIds: string[];
};

export const SESSION_GAP_MINUTES = 45;

/** Games split into sessions at gaps longer than `gapMinutes` between game starts. */
export function sessions(matches: readonly PlayerMatch[], gapMinutes = SESSION_GAP_MINUTES): Session[] {
  const groups: PlayerMatch[][] = [];
  let previous: PlayerMatch | null = null;
  for (const m of chronological(matches)) {
    const gap = previous ? Date.parse(m.playedAt) - Date.parse(previous.playedAt) : Infinity;
    if (gap > gapMinutes * 60_000) groups.push([]);
    groups.at(-1)!.push(m);
    previous = m;
  }
  return groups.map((games) => {
    const won = wins(games);
    return {
      id: games[0].replayId,
      startedAt: games[0].playedAt,
      endedAt: games.at(-1)!.playedAt,
      games: games.length,
      wins: won,
      losses: games.length - won,
      winRate: won / games.length,
      results: games.map((g) => g.result),
      playlists: [...new Set(games.map((g) => g.playlist))],
      replayIds: games.map((g) => g.replayId),
    };
  });
}

// ---------------------------------------------------------------------------
// Carry index

export type CarryIndex = {
  /** Mean of (score / team score) × team size. 1.0 is a fair share. */
  value: number | null;
  /** Team games it is based on (1v1 games and scoreless teams excluded). */
  games: number;
};

export function carryIndex(matches: readonly PlayerMatch[]): CarryIndex {
  const shares = matches
    .filter((m) => m.teamSize >= 2 && m.teamScore > 0)
    .map((m) => (m.core.score / m.teamScore) * m.teamSize);
  return { value: mean(shares), games: shares.length };
}

// ---------------------------------------------------------------------------
// Radar: six axes normalized 0..100 against the squad.

export type RadarAxisId = "offense" | "defense" | "playmaking" | "boost" | "speed" | "aggression";

type Metric = (s: PlayerSummary) => number | null;

/**
 * Each axis averages its components; each component is scaled to the squad's
 * best value (best = 100). All components are higher-is-more.
 */
export const RADAR_AXES: readonly { id: RadarAxisId; label: string; description: string; components: readonly Metric[] }[] = [
  {
    id: "offense",
    label: "Offense",
    description: "Goals and shots per game",
    components: [(s) => s.perGame.goals, (s) => s.perGame.shots],
  },
  {
    id: "defense",
    label: "Defense",
    description: "Saves per game and time in the defensive third",
    components: [(s) => s.perGame.saves, (s) => s.deep?.defensiveThirdPct ?? null],
  },
  { id: "playmaking", label: "Playmaking", description: "Assists per game", components: [(s) => s.perGame.assists] },
  { id: "boost", label: "Boost", description: "Boost used per minute", components: [(s) => s.deep?.bpm ?? null] },
  {
    id: "speed",
    label: "Speed",
    description: "Average speed and time at supersonic",
    components: [(s) => s.deep?.avgSpeed ?? null, (s) => s.deep?.supersonicPct ?? null],
  },
  {
    id: "aggression",
    label: "Aggression",
    description: "Demos per game and time in the offensive third",
    components: [(s) => s.deep?.demosInflictedPerGame ?? null, (s) => s.deep?.offensiveThirdPct ?? null],
  },
];

export type RadarPlayer = { key: PlayerKey; name: string; values: Record<RadarAxisId, number | null> };
export type RadarChart = {
  axes: { id: RadarAxisId; label: string; description: string }[];
  players: RadarPlayer[];
};

export function radarAxes(players: readonly PlayerInput[]): RadarChart {
  const summaries = players.map((p) => summarizePlayer(p.matches));
  const result: RadarPlayer[] = players.map((p) => ({
    key: p.key,
    name: p.name,
    values: {} as Record<RadarAxisId, number | null>,
  }));
  for (const axis of RADAR_AXES) {
    const scaled = axis.components.map((metric) => {
      const raw = summaries.map(metric);
      const best = Math.max(0, ...raw.map((v) => v ?? 0));
      return raw.map((v) => (v === null ? null : best === 0 ? 0 : v / best));
    });
    result.forEach((player, i) => {
      const parts = scaled.flatMap((component) => (component[i] === null ? [] : [component[i]!]));
      const avg = mean(parts);
      player.values[axis.id] = avg === null ? null : Math.round(avg * 1000) / 10;
    });
  }
  return { axes: RADAR_AXES.map(({ id, label, description }) => ({ id, label, description })), players: result };
}

// ---------------------------------------------------------------------------
// Head to head

export type StatFormat = "rate" | "decimal" | "integer" | "percent" | "multiplier" | "speed";

export type CompareRow = {
  id: string;
  label: string;
  a: number | null;
  b: number | null;
  format: StatFormat;
  /** Which side is better on this stat; null when either side lacks it. */
  better: "a" | "b" | "tie" | null;
};

export type HeadToHead = {
  together: { games: number; wins: number; losses: number; winRate: number | null };
  against: { games: number; aWins: number; bWins: number };
};

export type Comparison = { rows: CompareRow[]; headToHead: HeadToHead };

type CompareStat = {
  id: string;
  label: string;
  format: StatFormat;
  higherIsBetter: boolean;
  value: (s: PlayerSummary, carry: CarryIndex) => number | null;
};

const COMPARE_STATS: readonly CompareStat[] = [
  { id: "winRate", label: "Win rate", format: "rate", higherIsBetter: true, value: (s) => s.winRate },
  { id: "mvpRate", label: "MVP rate", format: "rate", higherIsBetter: true, value: (s) => s.mvpRate },
  { id: "avgScore", label: "Score / game", format: "integer", higherIsBetter: true, value: (s) => s.avgScore },
  { id: "goals", label: "Goals / game", format: "decimal", higherIsBetter: true, value: (s) => s.perGame.goals },
  { id: "assists", label: "Assists / game", format: "decimal", higherIsBetter: true, value: (s) => s.perGame.assists },
  { id: "saves", label: "Saves / game", format: "decimal", higherIsBetter: true, value: (s) => s.perGame.saves },
  { id: "shots", label: "Shots / game", format: "decimal", higherIsBetter: true, value: (s) => s.perGame.shots },
  { id: "shooting", label: "Shooting", format: "rate", higherIsBetter: true, value: (s) => s.shootingRate },
  { id: "carry", label: "Carry index", format: "multiplier", higherIsBetter: true, value: (_s, c) => c.value },
  { id: "bpm", label: "Boost / min", format: "integer", higherIsBetter: true, value: (s) => s.deep?.bpm ?? null },
  {
    id: "zeroBoost",
    label: "Time on zero boost",
    format: "percent",
    higherIsBetter: false,
    value: (s) => s.deep?.zeroBoostPct ?? null,
  },
  { id: "speed", label: "Avg speed", format: "speed", higherIsBetter: true, value: (s) => s.deep?.avgSpeed ?? null },
  {
    id: "supersonic",
    label: "Supersonic",
    format: "percent",
    higherIsBetter: true,
    value: (s) => s.deep?.supersonicPct ?? null,
  },
  {
    id: "behindBall",
    label: "Behind the ball",
    format: "percent",
    higherIsBetter: true,
    value: (s) => s.deep?.behindBallPct ?? null,
  },
  {
    id: "demos",
    label: "Demos / game",
    format: "decimal",
    higherIsBetter: true,
    value: (s) => s.deep?.demosInflictedPerGame ?? null,
  },
  {
    id: "demosTaken",
    label: "Demoed / game",
    format: "decimal",
    higherIsBetter: false,
    value: (s) => s.deep?.demosTakenPerGame ?? null,
  },
];

export function compare(a: PlayerInput, b: PlayerInput): Comparison {
  const sa = summarizePlayer(a.matches);
  const sb = summarizePlayer(b.matches);
  const ca = carryIndex(a.matches);
  const cb = carryIndex(b.matches);
  const rows = COMPARE_STATS.map((stat): CompareRow => {
    const va = stat.value(sa, ca);
    const vb = stat.value(sb, cb);
    let better: CompareRow["better"] = null;
    if (va !== null && vb !== null) {
      better = va === vb ? "tie" : va > vb === stat.higherIsBetter ? "a" : "b";
    }
    return { id: stat.id, label: stat.label, a: va, b: vb, format: stat.format, better };
  });
  return { rows, headToHead: headToHead(a, b) };
}

function headToHead(a: PlayerInput, b: PlayerInput): HeadToHead {
  // Each game from A's point of view; B's rows fill in games A has not synced.
  const games = new Map<string, { result: MatchResult; together: boolean }>();
  const flip = (r: MatchResult): MatchResult => (r === "win" ? "loss" : "win");
  for (const m of a.matches) {
    if (m.teammates.includes(b.key)) games.set(gameKey(m), { result: m.result, together: true });
    else if (m.opponents.includes(b.key)) games.set(gameKey(m), { result: m.result, together: false });
  }
  for (const m of b.matches) {
    if (games.has(gameKey(m))) continue;
    if (m.teammates.includes(a.key)) games.set(gameKey(m), { result: m.result, together: true });
    else if (m.opponents.includes(a.key)) games.set(gameKey(m), { result: flip(m.result), together: false });
  }
  const all = [...games.values()];
  const together = all.filter((g) => g.together);
  const against = all.filter((g) => !g.together);
  const togetherWins = together.filter((g) => g.result === "win").length;
  const aWins = against.filter((g) => g.result === "win").length;
  return {
    together: {
      games: together.length,
      wins: togetherWins,
      losses: together.length - togetherWins,
      winRate: ratio(togetherWins, together.length),
    },
    against: { games: against.length, aWins, bWins: against.length - aWins },
  };
}

// ---------------------------------------------------------------------------
// Formatting, shared by insights and the UI.

export function formatStat(value: number | null, format: StatFormat): string {
  if (value === null) return "–";
  switch (format) {
    case "rate":
      return `${Math.round(value * 100)}%`;
    case "percent":
      return `${Math.round(value)}%`;
    case "decimal":
      return value.toFixed(2);
    case "integer":
      return Math.round(value).toLocaleString("en-US");
    case "multiplier":
      return `${value.toFixed(2)}×`;
    case "speed":
      return `${Math.round(value).toLocaleString("en-US")} uu/s`;
  }
}

export function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: DISPLAY_TIME_ZONE });
}

// ---------------------------------------------------------------------------
// Insights. Every body says "across synced replays": we never see a lifetime.

const INSIGHT_ORDER: Record<InsightKind, number> = {
  tilt: 0,
  streak: 1,
  "trend-up": 2,
  "trend-down": 3,
  carry: 4,
  clutch: 5,
  "saves-leader": 6,
  "best-playlist": 7,
  "session-decay": 8,
};

export const INSIGHT_THRESHOLDS = {
  tiltLosses: 3,
  hotStreakWins: 4,
  legendaryStreakWins: 6,
  bestPlaylistMinGames: 5,
  decayMinGamesPerHalf: 10,
  decayMinSessionGames: 4,
  decayMinDrop: 0.15,
  rankTrendMinGames: 10,
  /** Rank score is 4 per tier, so 2 is half a tier. */
  rankTrendMinDelta: 2,
  winRateTrendWindow: 20,
  winRateTrendMinDelta: 0.15,
  carryMinGames: 10,
  carryStrong: 1.2,
  leaderMinGames: 5,
} as const;

function byPriority(a: Insight, b: Insight): number {
  return INSIGHT_ORDER[a.kind] - INSIGHT_ORDER[b.kind];
}

function insight(fields: Omit<Insight, "id"> & { playerKey: PlayerKey; scope: "player" | "squad" }): Insight {
  const { scope, ...rest } = fields;
  return { id: `${rest.kind}:${scope === "squad" ? "squad" : rest.playerKey}`, ...rest };
}

function points(delta: number): string {
  const pts = Math.round(delta * 100);
  return `${pts > 0 ? "+" : pts < 0 ? "\u2212" : ""}${Math.abs(pts)} pts`;
}

export function insightsForPlayer(player: PlayerInput): Insight[] {
  const { key, name, matches } = player;
  const t = INSIGHT_THRESHOLDS;
  const out: Insight[] = [];
  if (matches.length === 0) return out;
  const own = { playerKey: key, scope: "player" } as const;
  const allSessions = sessions(matches);

  // Tilt: the latest session ends on a loss streak.
  const latest = allSessions.at(-1)!;
  let trailingLosses = 0;
  for (let i = latest.results.length - 1; i >= 0 && latest.results[i] === "loss"; i--) trailingLosses++;
  if (trailingLosses >= t.tiltLosses) {
    out.push(
      insight({
        ...own,
        kind: "tilt",
        tone: "bad",
        title: "Tilt warning",
        body: `${name} closed their latest session with ${trailingLosses} straight losses, across synced replays. Maybe take a break.`,
        metric: `${trailingLosses}L`,
        phrase: trailingLosses >= 5 ? "skillIssue" : "believeInUBigDawg",
      }),
    );
  }

  // Hot streak.
  const streak = currentStreak(matches);
  if (streak?.result === "win" && streak.count >= t.hotStreakWins) {
    out.push(
      insight({
        ...own,
        kind: "streak",
        tone: "good",
        title: "On a heater",
        body: `${name} has won ${streak.count} in a row, across synced replays.`,
        metric: `${streak.count}W`,
        ...(streak.count >= t.legendaryStreakWins ? { phrase: "legendaryRun" as const } : {}),
      }),
    );
  }

  const trend = rankTrend(player) ?? winRateTrend(player);
  if (trend) out.push(trend);

  // Carry.
  const carry = carryIndex(matches);
  if (carry.value !== null && carry.games >= t.carryMinGames && carry.value >= t.carryStrong) {
    out.push(
      insight({
        ...own,
        kind: "carry",
        tone: "good",
        title: "Carrying the team",
        body: `${name} earns ${formatStat(carry.value, "multiplier")} a fair share of team score over ${carry.games} team games, across synced replays.`,
        metric: formatStat(carry.value, "multiplier"),
        phrase: "letTheTeamCook",
      }),
    );
  }

  // Best playlist, when there is a choice and it is a winning one.
  const rate = (p: PlaylistSummary) => p.winRate ?? 0;
  const eligible = summarizePlaylists(matches).filter((p) => p.games >= t.bestPlaylistMinGames);
  const best =
    eligible.length >= 2
      ? eligible.reduce((x, y) => (rate(y) > rate(x) || (rate(y) === rate(x) && y.games > x.games) ? y : x))
      : null;
  if (best && rate(best) > 0.5) {
    out.push(
      insight({
        ...own,
        kind: "best-playlist",
        tone: "good",
        title: `Best in ${best.short}`,
        body: `${name} wins ${formatStat(best.winRate, "rate")} of ${best.games} ${best.label} games, the best of any playlist across synced replays.`,
        metric: formatStat(best.winRate, "rate"),
      }),
    );
  }

  // Session decay: early vs late games within longer sessions.
  const long = allSessions.filter((s) => s.games >= t.decayMinSessionGames);
  const early: MatchResult[] = [];
  const late: MatchResult[] = [];
  for (const s of long) {
    const half = Math.floor(s.games / 2);
    early.push(...s.results.slice(0, half));
    late.push(...s.results.slice(s.games - half));
  }
  if (early.length >= t.decayMinGamesPerHalf) {
    const earlyRate = early.filter((r) => r === "win").length / early.length;
    const lateRate = late.filter((r) => r === "win").length / late.length;
    if (earlyRate - lateRate >= t.decayMinDrop) {
      out.push(
        insight({
          ...own,
          kind: "session-decay",
          tone: "bad",
          title: "Fades late in sessions",
          body: `${name} wins ${formatStat(earlyRate, "rate")} of early-session games but ${formatStat(lateRate, "rate")} late, over ${long.length} sessions across synced replays.`,
          metric: points(lateRate - earlyRate),
        }),
      );
    }
  }

  return out.sort(byPriority);
}

function rankTrend(player: PlayerInput): Insight | null {
  const t = INSIGHT_THRESHOLDS;
  // The ranked playlist that moved the most, among those with enough games.
  const change = (p: PlaylistSummary) => p.timeline.at(-1)!.rankScore - p.timeline[0].rankScore;
  const ranked = summarizePlaylists(player.matches)
    .filter((p) => p.timeline.length >= t.rankTrendMinGames)
    .sort((a, b) => Math.abs(change(b)) - Math.abs(change(a)) || b.timeline.length - a.timeline.length)[0];
  if (!ranked) return null;
  const first = ranked.timeline[0];
  const last = ranked.timeline.at(-1)!;
  const delta = change(ranked);
  if (Math.abs(delta) < t.rankTrendMinDelta) return null;
  const up = delta > 0;
  return insight({
    playerKey: player.key,
    scope: "player",
    kind: up ? "trend-up" : "trend-down",
    tone: up ? "good" : "bad",
    title: up ? `Climbing in ${ranked.short}` : `Sliding in ${ranked.short}`,
    body: `${player.name} went from ${first.label} to ${last.label} in ${ranked.label}, across synced replays.`,
    metric: `${up ? "+" : "−"}${Math.abs(delta)} div`,
    ...(up ? { phrase: delta >= 8 ? ("delusionalGoalsWork" as const) : ("nowWereTalking" as const) } : {}),
  });
}

function winRateTrend(player: PlayerInput): Insight | null {
  const t = INSIGHT_THRESHOLDS;
  const sorted = chronological(player.matches);
  const n = t.winRateTrendWindow;
  if (sorted.length < 2 * n) return null;
  const recent = sorted.slice(-n);
  const before = sorted.slice(-2 * n, -n);
  const delta = wins(recent) / n - wins(before) / n;
  if (Math.abs(delta) < t.winRateTrendMinDelta) return null;
  const up = delta > 0;
  return insight({
    playerKey: player.key,
    scope: "player",
    kind: up ? "trend-up" : "trend-down",
    tone: up ? "good" : "bad",
    title: up ? "Form is rising" : "Form is dipping",
    body: `${player.name} won ${wins(recent)} of the last ${n} games versus ${wins(before)} of the ${n} before, across synced replays.`,
    metric: points(delta),
    ...(up ? { phrase: "nowWereTalking" as const } : {}),
  });
}

/** Cross-player insights: who leads the squad. Per-player insights come from insightsForPlayer. */
export function insightsForSquad(players: readonly PlayerInput[]): Insight[] {
  const t = INSIGHT_THRESHOLDS;
  const out: Insight[] = [];

  // A leader needs at least two qualifying players to lead.
  const leader = (rows: { p: PlayerInput; value: number; games: number }[]) =>
    rows.length >= 2 ? rows.reduce((x, y) => (y.value > x.value ? y : x)) : null;

  const saves = leader(
    players.flatMap((p) => {
      const s = summarizePlayer(p.matches);
      return s.perGame.saves !== null && s.detailedGames >= t.leaderMinGames
        ? [{ p, value: s.perGame.saves, games: s.detailedGames }]
        : [];
    }),
  );
  if (saves) {
    out.push(
      insight({
        playerKey: saves.p.key,
        scope: "squad",
        kind: "saves-leader",
        tone: "good",
        title: "Last line of defense",
        body: `${saves.p.name} leads the squad with ${saves.value.toFixed(2)} saves per game over ${saves.games} games, across synced replays.`,
        metric: `${saves.value.toFixed(1)}/g`,
      }),
    );
  }

  const clutch = leader(
    players.flatMap((p) => {
      const close = p.matches.filter((m) => m.overtime || Math.abs(m.teamGoals - m.opponentGoals) === 1);
      return close.length >= t.leaderMinGames ? [{ p, value: wins(close) / close.length, games: close.length }] : [];
    }),
  );
  if (clutch && clutch.value > 0.5) {
    out.push(
      insight({
        playerKey: clutch.p.key,
        scope: "squad",
        kind: "clutch",
        tone: "good",
        title: "Clutch gene",
        body: `${clutch.p.name} wins ${formatStat(clutch.value, "rate")} of one-goal and overtime games (${clutch.games} played), the best in the squad across synced replays.`,
        metric: formatStat(clutch.value, "rate"),
        phrase: "fiveHundredIqMove",
      }),
    );
  }

  const carry = leader(
    players.flatMap((p) => {
      const c = carryIndex(p.matches);
      return c.value !== null && c.games >= t.carryMinGames ? [{ p, value: c.value, games: c.games }] : [];
    }),
  );
  if (carry && carry.value > 1) {
    out.push(
      insight({
        playerKey: carry.p.key,
        scope: "squad",
        kind: "carry",
        tone: "good",
        title: "Squad carry",
        body: `${carry.p.name} has the squad's highest carry index, ${formatStat(carry.value, "multiplier")} a fair share of team score over ${carry.games} team games, across synced replays.`,
        metric: formatStat(carry.value, "multiplier"),
        phrase: "wellDeserved",
      }),
    );
  }

  return out.sort(byPriority);
}
