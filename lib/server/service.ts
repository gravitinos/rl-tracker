/**
 * The server-side facade the UI and API routes import. Every function returns
 * plain serializable view models carrying `mode` and a coverage note, so pages
 * can label demo data and say that stats are "across synced replays".
 */
import {
  coverage,
  carryIndex,
  compare,
  currentStreak,
  insightsForPlayer,
  insightsForSquad,
  radarAxes,
  rankHistory,
  rollingForm,
  scoreDistribution,
  sessions,
  summarizePlayer,
  summarizePlaylists,
  type CarryIndex,
  type Comparison,
  type Coverage,
  type FormPoint,
  type PlayerSummary,
  type PlaylistSummary,
  type RadarChart,
  type RankSeries,
  type ScoreBucket,
  type Session,
  type Streak,
} from "@/lib/analytics";
import {
  PLAYLISTS,
  parsePlayerKey,
  rankName,
  toPlayerKey,
  type DataMode,
  type Insight,
  type MatchDetail,
  type MatchResult,
  type Platform,
  type PlayerCandidate,
  type PlayerKey,
  type PlayerMatch,
  type PlaylistGroup,
  type PlaylistId,
  type Rank,
  type SquadPlayer,
  type TeamColor,
} from "@/lib/domain";
import { BallchasingError } from "./ballchasing/client";
import { parseReplayDetail } from "./ballchasing/parse";
import { DEMO_PEOPLE } from "./demo/universe";
import { searchPlayers as runSearch } from "./search";
import { getMode, getSource } from "./source";
import { getStore } from "./store";
import {
  syncPlayer as runSyncPlayer,
  syncSquad as runSyncSquad,
  type SquadSyncResult,
  type SyncDeps,
  type SyncResult,
} from "./sync";

export { getMode };
export type { SquadSyncResult, SyncResult };

// ---------------------------------------------------------------------------
// Shared view-model pieces

export type DbKind = "neon" | "memory";

/** On every view: where the data came from and when the view was built. */
export type ViewMeta = { mode: DataMode; db: DbKind; generatedAt: string };

export type SquadRef = { key: PlayerKey; name: string };

/** A player's match plus which squad mates shared the lobby. */
export type MatchRow = PlayerMatch & { squadTeammates: SquadRef[]; squadOpponents: SquadRef[] };

/** One game across the squad, for the squad feed. */
export type SquadGame = {
  replayId: string;
  playedAt: string;
  playlist: PlaylistId;
  playlistLabel: string;
  overtime: boolean;
  players: { key: PlayerKey; name: string; team: TeamColor; result: MatchResult; score: number; mvp: boolean }[];
};

export type HeadlineRank = { playlist: PlaylistId; short: string; rank: Rank; label: string };

export type SquadMemberCard = {
  player: SquadPlayer;
  summary: PlayerSummary;
  coverage: Coverage;
  /** Current rank in the ranked playlist they play most. */
  headlineRank: HeadlineRank | null;
  playlists: PlaylistSummary[];
  /** Last 10 results, oldest first. */
  form: MatchResult[];
  streak: Streak | null;
  carry: CarryIndex;
};

export type SquadOverview = ViewMeta & {
  squad: SquadMemberCard[];
  /** Squad leaders first, then each player's insights, by priority. */
  insights: Insight[];
  radar: RadarChart;
  /** Newest first. */
  recentGames: SquadGame[];
  coverage: Coverage;
};

export type PlayerOverview = ViewMeta & {
  player: SquadPlayer;
  summary: PlayerSummary;
  coverage: Coverage;
  playlists: PlaylistSummary[];
  rankHistory: RankSeries[];
  /** Rolling 10-game form, oldest first. */
  form: FormPoint[];
  scoreDistribution: ScoreBucket[];
  /** Latest 20 sessions, oldest first. */
  sessions: Session[];
  insights: Insight[];
  carry: CarryIndex;
  streak: Streak | null;
  /** Newest first, up to 50. */
  recentMatches: MatchRow[];
};

export type PlaylistOverview = ViewMeta & {
  player: SquadPlayer;
  playlist: { id: PlaylistId; label: string; short: string; group: PlaylistGroup };
  summary: PlayerSummary;
  coverage: Coverage;
  /** Null when the player has no games in this playlist. */
  playlistSummary: PlaylistSummary | null;
  rankSeries: RankSeries | null;
  form: FormPoint[];
  scoreDistribution: ScoreBucket[];
  sessions: Session[];
  recentMatches: MatchRow[];
};

export type MatchView = ViewMeta & {
  match: MatchDetail;
  /** ballchasing.com replay page; null in demo mode, where the replay is fictional. */
  externalUrl: string | null;
  squad: SquadRef[];
};

export type ComparisonView = ViewMeta & {
  a: SquadPlayer;
  b: SquadPlayer;
  summaries: { a: PlayerSummary; b: PlayerSummary };
  comparison: Comparison;
  radar: RadarChart;
  coverage: { a: Coverage; b: Coverage };
};

export type SearchView = ViewMeta & {
  query: string;
  platform: Platform | null;
  candidates: PlayerCandidate[];
  /** True when served from the 10-minute search cache. */
  cached: boolean;
};

export type HealthView = { ok: boolean; mode: DataMode; db: DbKind; time: string };

export type ServiceErrorKind = "invalid-input" | "not-found" | "rate-limited" | "upstream";

/** Thrown by the facade; routes map `kind` to an HTTP status. */
export class ServiceError extends Error {
  constructor(
    readonly kind: ServiceErrorKind,
    message: string,
  ) {
    super(message);
    this.name = "ServiceError";
  }
}

// ---------------------------------------------------------------------------
// Wiring

function deps(): SyncDeps {
  const mode = getMode();
  return { mode, store: getStore(), source: getSource(mode), now: () => new Date() };
}

function meta(d: SyncDeps): ViewMeta {
  return { mode: d.mode, db: d.store.kind, generatedAt: d.now().toISOString() };
}

let demoSeeding: Promise<void> | null = null;

/** The deployed demo is never empty: an empty demo squad is filled with the demo crew. */
async function ensureDemoSquad(d: SyncDeps): Promise<void> {
  if (d.mode !== "demo") return;
  if ((await d.store.listSquad("demo")).length > 0) return;
  demoSeeding ??= (async () => {
    const base = d.now().getTime();
    const crew = DEMO_PEOPLE.filter((p) => p.squad);
    for (const [i, person] of crew.entries()) {
      await d.store.addSquadPlayer("demo", {
        key: toPlayerKey(person.platform, person.id),
        platform: person.platform,
        platformId: person.id,
        name: person.name,
        addedAt: new Date(base + i).toISOString(),
      });
    }
    await runSyncSquad(d, { force: true });
  })().finally(() => {
    demoSeeding = null;
  });
  await demoSeeding;
}

/** Wiring for every entry point but health; in demo mode an empty squad is seeded first. */
async function ready(): Promise<SyncDeps> {
  const d = deps();
  await ensureDemoSquad(d);
  return d;
}

async function loadSquad(d: SyncDeps) {
  const squad = await d.store.listSquad(d.mode);
  const rows = await d.store.listMatches(
    d.mode,
    squad.map((p) => p.key),
  );
  const matchesByKey = new Map<PlayerKey, PlayerMatch[]>(squad.map((p) => [p.key, []]));
  for (const { match } of rows) matchesByKey.get(match.playerKey)?.push(match);
  return { squad, matchesByKey };
}

function requireKey(raw: string): PlayerKey {
  const parsed = parsePlayerKey(raw);
  if (!parsed) throw new ServiceError("invalid-input", "Player keys look like platform:id, e.g. steam:7656119…");
  return toPlayerKey(parsed.platform, parsed.id);
}

function toRows(matches: readonly PlayerMatch[], squad: readonly SquadPlayer[], limit: number): MatchRow[] {
  const names = new Map(squad.map((p) => [p.key, p.name]));
  const refs = (keys: readonly PlayerKey[]) =>
    keys.flatMap((key) => (names.has(key) ? [{ key, name: names.get(key)! }] : []));
  return [...matches]
    .sort((a, b) => b.playedAt.localeCompare(a.playedAt))
    .slice(0, limit)
    .map((m) => ({ ...m, squadTeammates: refs(m.teammates), squadOpponents: refs(m.opponents) }));
}

/** Shared games appear once per squad member; count each game once. */
function oneRowPerGame(matches: readonly PlayerMatch[]): PlayerMatch[] {
  const seen = new Map<string, PlayerMatch>();
  for (const m of matches) if (!seen.has(`${m.playedAt}|${m.playlist}`)) seen.set(`${m.playedAt}|${m.playlist}`, m);
  return [...seen.values()];
}

function headlineRank(playlists: readonly PlaylistSummary[]): HeadlineRank | null {
  const ranked = playlists
    .filter((p) => p.currentRank)
    .sort((a, b) => b.timeline.length - a.timeline.length || b.lastPlayedAt.localeCompare(a.lastPlayedAt))[0];
  if (!ranked?.currentRank) return null;
  return { playlist: ranked.playlist, short: ranked.short, rank: ranked.currentRank, label: rankName(ranked.currentRank) };
}

function squadGames(squad: readonly SquadPlayer[], matchesByKey: Map<PlayerKey, PlayerMatch[]>, limit: number): SquadGame[] {
  const names = new Map(squad.map((p) => [p.key, p.name]));
  const games = new Map<string, SquadGame>();
  for (const [key, matches] of matchesByKey) {
    for (const m of matches) {
      const id = `${m.playedAt}|${m.playlist}`;
      let game = games.get(id);
      if (!game) {
        game = {
          replayId: m.replayId,
          playedAt: m.playedAt,
          playlist: m.playlist,
          playlistLabel: PLAYLISTS[m.playlist].label,
          overtime: m.overtime,
          players: [],
        };
        games.set(id, game);
      }
      game.players.push({ key, name: names.get(key)!, team: m.team, result: m.result, score: m.core.score, mvp: m.core.mvp });
    }
  }
  return [...games.values()].sort((a, b) => b.playedAt.localeCompare(a.playedAt)).slice(0, limit);
}

// ---------------------------------------------------------------------------
// Reads

export async function getHealth(): Promise<HealthView> {
  const d = deps();
  const time = d.now().toISOString();
  try {
    await d.store.listSquad(d.mode);
    return { ok: true, mode: d.mode, db: d.store.kind, time };
  } catch {
    return { ok: false, mode: d.mode, db: d.store.kind, time };
  }
}

export async function getSquadOverview(): Promise<SquadOverview> {
  const d = await ready();
  const { squad, matchesByKey } = await loadSquad(d);
  const inputs = squad.map((p) => ({ key: p.key, name: p.name, matches: matchesByKey.get(p.key)! }));
  const cards = squad.map((player): SquadMemberCard => {
    const matches = matchesByKey.get(player.key)!;
    const playlists = summarizePlaylists(matches);
    const chronological = [...matches].sort((a, b) => a.playedAt.localeCompare(b.playedAt));
    return {
      player,
      summary: summarizePlayer(matches),
      coverage: coverage(matches),
      headlineRank: headlineRank(playlists),
      playlists,
      form: chronological.slice(-10).map((m) => m.result),
      streak: currentStreak(matches),
      carry: carryIndex(matches),
    };
  });
  const insights = [...insightsForSquad(inputs), ...inputs.flatMap(insightsForPlayer)];
  return {
    ...meta(d),
    squad: cards,
    insights,
    radar: radarAxes(inputs),
    recentGames: squadGames(squad, matchesByKey, 20),
    coverage: coverage(oneRowPerGame([...matchesByKey.values()].flat())),
  };
}

export async function getPlayerOverview(rawKey: string): Promise<PlayerOverview | null> {
  const d = await ready();
  const key = requireKey(rawKey);
  const { squad, matchesByKey } = await loadSquad(d);
  const player = squad.find((p) => p.key === key);
  if (!player) return null;
  const matches = matchesByKey.get(key)!;
  const snapshots = await d.store.listRankSnapshots(d.mode, [key]);
  return {
    ...meta(d),
    player,
    summary: summarizePlayer(matches),
    coverage: coverage(matches),
    playlists: summarizePlaylists(matches),
    rankHistory: rankHistory(matches, snapshots),
    form: rollingForm(matches),
    scoreDistribution: scoreDistribution(matches),
    sessions: sessions(matches).slice(-20),
    insights: insightsForPlayer({ key, name: player.name, matches }),
    carry: carryIndex(matches),
    streak: currentStreak(matches),
    recentMatches: toRows(matches, squad, 50),
  };
}

export async function getPlaylistOverview(rawKey: string, playlist: PlaylistId): Promise<PlaylistOverview | null> {
  const d = await ready();
  const key = requireKey(rawKey);
  const { squad, matchesByKey } = await loadSquad(d);
  const player = squad.find((p) => p.key === key);
  if (!player) return null;
  const matches = matchesByKey.get(key)!.filter((m) => m.playlist === playlist);
  const snapshots = await d.store.listRankSnapshots(d.mode, [key]);
  const info = PLAYLISTS[playlist];
  return {
    ...meta(d),
    player,
    playlist: { id: playlist, label: info.label, short: info.short, group: info.group },
    summary: summarizePlayer(matches),
    coverage: coverage(matches),
    playlistSummary: summarizePlaylists(matches)[0] ?? null,
    rankSeries: rankHistory(matches, snapshots).find((s) => s.playlist === playlist) ?? null,
    form: rollingForm(matches),
    scoreDistribution: scoreDistribution(matches),
    sessions: sessions(matches).slice(-20),
    recentMatches: toRows(matches, squad, 50),
  };
}

/** A synced game's full view. Fetches the detail on demand if no sync has yet. */
export async function getMatch(replayId: string): Promise<MatchView | null> {
  const d = await ready();
  const { squad, matchesByKey } = await loadSquad(d);
  const synced = [...matchesByKey.values()].some((list) => list.some((m) => m.replayId === replayId));
  if (!synced) return null;
  let detail: MatchDetail | null = null;
  const stored = (await d.store.getReplays(d.mode, [replayId])).get(replayId);
  if (stored?.status === "ok") {
    detail = stored.detail;
  } else if (!stored) {
    try {
      const parsed = parseReplayDetail(await d.source.getReplay(replayId));
      if (parsed.status === "ok") {
        detail = parsed.detail;
        await d.store.putReplays(d.mode, [{ replayId, replay: parsed, fetchedAt: d.now().toISOString() }]);
      }
    } catch (error) {
      throw toServiceError(error);
    }
  }
  if (!detail) return null;
  const inSquad = new Set(squad.map((p) => p.key));
  const mark = (players: MatchDetail["teams"]["blue"]["players"]) =>
    players.map((p) => ({ ...p, inSquad: inSquad.has(p.key) }));
  return {
    ...meta(d),
    match: {
      ...detail,
      teams: {
        blue: { ...detail.teams.blue, players: mark(detail.teams.blue.players) },
        orange: { ...detail.teams.orange, players: mark(detail.teams.orange.players) },
      },
    },
    externalUrl: d.mode === "live" ? detail.ballchasingUrl : null,
    squad: squad.map((p) => ({ key: p.key, name: p.name })),
  };
}

export async function getComparison(rawA: string, rawB: string): Promise<ComparisonView | null> {
  const d = await ready();
  const keyA = requireKey(rawA);
  const keyB = requireKey(rawB);
  const { squad, matchesByKey } = await loadSquad(d);
  const a = squad.find((p) => p.key === keyA);
  const b = squad.find((p) => p.key === keyB);
  if (!a || !b) return null;
  const inputA = { key: a.key, name: a.name, matches: matchesByKey.get(a.key)! };
  const inputB = { key: b.key, name: b.name, matches: matchesByKey.get(b.key)! };
  // Normalized against the whole squad, so the two shapes match the squad page's scale.
  const squadRadar = radarAxes(squad.map((p) => ({ key: p.key, name: p.name, matches: matchesByKey.get(p.key)! })));
  return {
    ...meta(d),
    a,
    b,
    summaries: { a: summarizePlayer(inputA.matches), b: summarizePlayer(inputB.matches) },
    comparison: compare(inputA, inputB),
    radar: { axes: squadRadar.axes, players: squadRadar.players.filter((p) => p.key === a.key || p.key === b.key) },
    coverage: { a: coverage(inputA.matches), b: coverage(inputB.matches) },
  };
}

export async function searchPlayers(input: { name: string; platform?: Platform }): Promise<SearchView> {
  const d = await ready();
  const query = input.name.trim();
  if (query.length < 2) throw new ServiceError("invalid-input", "Search needs at least 2 characters.");
  try {
    const result = await runSearch(d, { name: query, platform: input.platform });
    return { ...meta(d), query, platform: input.platform ?? null, ...result };
  } catch (error) {
    throw toServiceError(error);
  }
}

// ---------------------------------------------------------------------------
// Writes

/** Adds a player found by search, then runs a quick first sync (details fill in on later syncs). */
export async function addToSquad(rawKey: string, name: string): Promise<{ player: SquadPlayer; sync: SyncResult }> {
  const d = await ready();
  const key = requireKey(rawKey);
  const parsed = parsePlayerKey(key)!;
  const trimmed = name.trim();
  if (!trimmed) throw new ServiceError("invalid-input", "A player needs a name.");
  const player = await d.store.addSquadPlayer(d.mode, {
    key,
    platform: parsed.platform,
    platformId: parsed.id,
    name: trimmed,
    addedAt: d.now().toISOString(),
  });
  const sync = await runSyncPlayer(d, key, { detailLimit: 10, deadline: Date.now() + 25_000 });
  return { player: (await d.store.getSquadPlayer(d.mode, key)) ?? player, sync };
}

export async function removeFromSquad(rawKey: string): Promise<{ removed: boolean }> {
  const d = await ready();
  return { removed: await d.store.removeSquadPlayer(d.mode, requireKey(rawKey)) };
}

export async function syncPlayer(rawKey: string): Promise<SyncResult> {
  const d = await ready();
  return runSyncPlayer(d, requireKey(rawKey), { deadline: Date.now() + 50_000 });
}

/** `force` skips the per-player cooldown; the cron job uses it. */
export async function syncSquad(options: { force?: boolean; budgetMs?: number } = {}): Promise<SquadSyncResult> {
  const d = await ready();
  return runSyncSquad(d, { force: options.force, deadline: Date.now() + (options.budgetMs ?? 240_000) });
}

function toServiceError(error: unknown): ServiceError {
  if (error instanceof ServiceError) return error;
  if (error instanceof BallchasingError) {
    if (error.kind === "rate-limited") return new ServiceError("rate-limited", error.message);
    if (error.kind === "not-found") return new ServiceError("not-found", error.message);
    return new ServiceError("upstream", error.message);
  }
  return new ServiceError("upstream", "Something went wrong talking to ballchasing.com.");
}
