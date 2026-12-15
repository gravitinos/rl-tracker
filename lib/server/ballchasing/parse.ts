/**
 * The boundary between ballchasing JSON and the domain. Everything past this
 * file speaks lib/domain types; raw shapes stop here. Replays in playlists we
 * do not track, players without a known platform id, and malformed items are
 * dropped rather than half-parsed.
 */
import { z } from "zod";
import {
  isPlatform,
  isPlaylistId,
  toPlayerKey,
  type CoreStats,
  type DeepStats,
  type MatchDetail,
  type MatchParticipant,
  type PlayerKey,
  type PlayerMatch,
  type PlaylistId,
  type Rank,
  type RankTier,
  type TeamColor,
} from "@/lib/domain";

const num = z.number().catch(0);

const RankSchema = z
  .object({ tier: z.number().int().optional(), division: z.number().int().optional() })
  .optional()
  .catch(undefined);

const PlayerIdSchema = z.object({ platform: z.string(), id: z.string() }).optional().catch(undefined);

const SummaryPlayerSchema = z.object({
  name: z.string().catch(""),
  id: PlayerIdSchema,
  score: num.optional(),
  mvp: z.boolean().optional().catch(undefined),
  rank: RankSchema,
});

const SummaryTeamSchema = z.object({
  goals: num.optional(),
  players: z.array(SummaryPlayerSchema).catch([]).optional(),
});

const ReplaySummarySchema = z.object({
  id: z.string(),
  rocket_league_id: z.string().optional().catch(undefined),
  map_name: z.string().optional().catch(undefined),
  map_code: z.string().optional().catch(undefined),
  playlist_id: z.string(),
  duration: num.optional(),
  overtime: z.boolean().optional().catch(undefined),
  season: z.number().optional().catch(undefined),
  season_type: z.string().optional().catch(undefined),
  date: z.string(),
  blue: SummaryTeamSchema.optional(),
  orange: SummaryTeamSchema.optional(),
});

const StatGroup = z.record(z.string(), z.unknown()).optional().catch(undefined);

const ReplayPlayerSchema = SummaryPlayerSchema.extend({
  stats: z
    .object({
      core: StatGroup,
      boost: StatGroup,
      movement: StatGroup,
      positioning: StatGroup,
      demo: StatGroup,
    })
    .optional()
    .catch(undefined),
});

const ReplayTeamSchema = z.object({
  players: z.array(ReplayPlayerSchema).catch([]).optional(),
  stats: z.object({ core: StatGroup }).optional().catch(undefined),
});

const ReplaySchema = ReplaySummarySchema.extend({
  status: z.literal("ok"),
  blue: ReplayTeamSchema,
  orange: ReplayTeamSchema,
});

const ReplayStatusSchema = z.object({ status: z.string() });

// ---------------------------------------------------------------------------
// Normalized list item: what a replay summary tells us, in domain terms.

export type ListingPlayer = {
  key: PlayerKey;
  name: string;
  score: number;
  mvp: boolean;
  rank: Rank | null;
};

export type ReplayListing = {
  replayId: string;
  /**
   * The same game uploaded by two players yields two replay ids; both carry the
   * game's rocket_league_id. Stored matches are keyed by this, so a duplicate
   * upload converges onto one row.
   */
  matchKey: string;
  playedAt: string;
  playlist: PlaylistId;
  season: string;
  mapName: string;
  durationSeconds: number;
  overtime: boolean;
  teams: Record<TeamColor, { goals: number; players: ListingPlayer[] }>;
};

export function parseReplayList(items: readonly unknown[]): ReplayListing[] {
  const listings: ReplayListing[] = [];
  for (const item of items) {
    const parsed = ReplaySummarySchema.safeParse(item);
    if (!parsed.success) continue;
    const listing = toListing(parsed.data);
    if (listing) listings.push(listing);
  }
  return listings;
}

type SummaryData = z.infer<typeof ReplaySummarySchema>;

function toListing(raw: SummaryData): ReplayListing | null {
  if (!isPlaylistId(raw.playlist_id)) return null;
  const playedAt = toIso(raw.date);
  if (!playedAt) return null;
  const playlist = raw.playlist_id;
  const ranked = isRankedPlaylist(playlist);
  const team = (t: SummaryData["blue"]) => ({
    goals: t?.goals ?? 0,
    players: (t?.players ?? []).flatMap((p): ListingPlayer[] => {
      const key = keyOf(p.id);
      if (!key) return [];
      return [{ key, name: p.name, score: p.score ?? 0, mvp: p.mvp ?? false, rank: ranked ? toRank(p.rank) : null }];
    }),
  });
  return {
    replayId: raw.id,
    matchKey: raw.rocket_league_id || raw.id,
    playedAt,
    playlist,
    season: toSeason(raw.season, raw.season_type),
    mapName: raw.map_name ?? raw.map_code ?? "Unknown arena",
    durationSeconds: raw.duration ?? 0,
    overtime: raw.overtime ?? false,
    teams: { blue: team(raw.blue), orange: team(raw.orange) },
  };
}

// ---------------------------------------------------------------------------
// Replay detail.

export type ParsedReplay = { status: "ok"; detail: MatchDetail } | { status: "pending" } | { status: "unusable" };

/** `inSquad` is left false: squad membership is a read-time concern. */
export function parseReplayDetail(raw: unknown): ParsedReplay {
  const status = ReplayStatusSchema.safeParse(raw);
  if (status.success && status.data.status === "pending") return { status: "pending" };
  const parsed = ReplaySchema.safeParse(raw);
  if (!parsed.success) return { status: "unusable" };
  const data = parsed.data;
  if (!isPlaylistId(data.playlist_id)) return { status: "unusable" };
  const playedAt = toIso(data.date);
  if (!playedAt) return { status: "unusable" };
  const ranked = isRankedPlaylist(data.playlist_id);

  const team = (t: z.infer<typeof ReplayTeamSchema>) => {
    const players = (t.players ?? []).flatMap((p): MatchParticipant[] => {
      const key = keyOf(p.id);
      if (!key) return [];
      const core = toCore(p.stats?.core, p.mvp);
      return [{ key, name: p.name, inSquad: false, rank: ranked ? toRank(p.rank) : null, core, deep: toDeep(p.stats) }];
    });
    const teamGoals = t.stats?.core ? numberAt(t.stats.core, "goals") : players.reduce((n, p) => n + p.core.goals, 0);
    return { goals: teamGoals, players };
  };

  return {
    status: "ok",
    detail: {
      replayId: data.id,
      ballchasingUrl: `https://ballchasing.com/replay/${encodeURIComponent(data.id)}`,
      playedAt,
      playlist: data.playlist_id,
      season: toSeason(data.season, data.season_type),
      mapName: data.map_name ?? data.map_code ?? "Unknown arena",
      durationSeconds: data.duration ?? 0,
      overtime: data.overtime ?? false,
      teams: { blue: team(data.blue), orange: team(data.orange) },
    },
  };
}

// ---------------------------------------------------------------------------
// One player's view of a game.

export function matchFromListing(listing: ReplayListing, playerKey: PlayerKey): PlayerMatch | null {
  const side = findSide(listing.teams, playerKey);
  if (!side) return null;
  const { color, player } = side;
  const own = listing.teams[color];
  const other = listing.teams[opposite(color)];
  return {
    replayId: listing.replayId,
    playerKey: player.key,
    playedAt: listing.playedAt,
    playlist: listing.playlist,
    season: listing.season,
    durationSeconds: listing.durationSeconds,
    overtime: listing.overtime,
    team: color,
    result: own.goals > other.goals ? "win" : "loss",
    teamGoals: own.goals,
    opponentGoals: other.goals,
    teamScore: own.players.reduce((n, p) => n + p.score, 0),
    teamSize: own.players.length,
    rank: player.rank,
    statsSource: "list",
    core: { score: player.score, goals: 0, assists: 0, saves: 0, shots: 0, mvp: player.mvp },
    deep: null,
    teammates: own.players.filter((p) => p !== player).map((p) => p.key),
    opponents: other.players.map((p) => p.key),
  };
}

export function matchFromDetail(detail: MatchDetail, playerKey: PlayerKey): PlayerMatch | null {
  const side = findSide(detail.teams, playerKey);
  if (!side) return null;
  const { color, player } = side;
  const own = detail.teams[color];
  const other = detail.teams[opposite(color)];
  return {
    replayId: detail.replayId,
    playerKey: player.key,
    playedAt: detail.playedAt,
    playlist: detail.playlist,
    season: detail.season,
    durationSeconds: detail.durationSeconds,
    overtime: detail.overtime,
    team: color,
    result: own.goals > other.goals ? "win" : "loss",
    teamGoals: own.goals,
    opponentGoals: other.goals,
    teamScore: own.players.reduce((n, p) => n + p.core.score, 0),
    teamSize: own.players.length,
    rank: player.rank,
    statsSource: "detail",
    core: player.core,
    deep: player.deep,
    teammates: own.players.filter((p) => p !== player).map((p) => p.key),
    opponents: other.players.map((p) => p.key),
  };
}

function findSide<P extends { key: PlayerKey }>(
  teams: Record<TeamColor, { players: P[] }>,
  playerKey: PlayerKey,
): { color: TeamColor; player: P } | null {
  const wanted = playerKey.toLowerCase();
  for (const color of ["blue", "orange"] as const) {
    const player = teams[color].players.find((p) => p.key.toLowerCase() === wanted);
    if (player) return { color, player };
  }
  return null;
}

function opposite(color: TeamColor): TeamColor {
  return color === "blue" ? "orange" : "blue";
}

// ---------------------------------------------------------------------------
// Field helpers.

export function isRankedPlaylist(playlist: PlaylistId): boolean {
  return playlist.startsWith("ranked-");
}

function keyOf(id: z.infer<typeof PlayerIdSchema>): PlayerKey | null {
  if (!id || !id.id) return null;
  const platform = id.platform.toLowerCase();
  return isPlatform(platform) ? toPlayerKey(platform, id.id) : null;
}

function toRank(raw: z.infer<typeof RankSchema>): Rank | null {
  const tier = raw?.tier;
  if (tier === undefined || tier < 1 || tier > 22) return null;
  const division = raw?.division;
  return {
    tier: tier as RankTier,
    division: division !== undefined && division >= 1 && division <= 4 ? division : null,
  };
}

function toSeason(season: number | undefined, seasonType: string | undefined): string {
  if (season === undefined) return "";
  return seasonType === "free2play" ? `f${season}` : String(season);
}

function toIso(date: string): string | null {
  const ms = Date.parse(date);
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

function numberAt(group: Record<string, unknown> | undefined, field: string): number {
  const value = group?.[field];
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function toCore(core: Record<string, unknown> | undefined, mvp: boolean | undefined): CoreStats {
  return {
    score: numberAt(core, "score"),
    goals: numberAt(core, "goals"),
    assists: numberAt(core, "assists"),
    saves: numberAt(core, "saves"),
    shots: numberAt(core, "shots"),
    mvp: mvp ?? core?.mvp === true,
  };
}

type RawStats = z.infer<typeof ReplayPlayerSchema>["stats"];

function toDeep(stats: RawStats): DeepStats | null {
  if (!stats?.boost || !stats.movement || !stats.positioning) return null;
  const { boost: b, movement: m, positioning: p, demo: d } = stats;
  return {
    boost: {
      bpm: numberAt(b, "bpm"),
      avgAmount: numberAt(b, "avg_amount"),
      amountCollected: numberAt(b, "amount_collected"),
      amountStolen: numberAt(b, "amount_stolen"),
      percentZeroBoost: numberAt(b, "percent_zero_boost"),
      percentFullBoost: numberAt(b, "percent_full_boost"),
      amountOverfill: numberAt(b, "amount_overfill"),
    },
    movement: {
      avgSpeed: numberAt(m, "avg_speed"),
      totalDistance: numberAt(m, "total_distance"),
      percentSupersonic: numberAt(m, "percent_supersonic_speed"),
      percentGround: numberAt(m, "percent_ground"),
      percentLowAir: numberAt(m, "percent_low_air"),
      percentHighAir: numberAt(m, "percent_high_air"),
      powerslideCount: numberAt(m, "count_powerslide"),
    },
    positioning: {
      avgDistanceToBall: numberAt(p, "avg_distance_to_ball"),
      percentDefensiveThird: numberAt(p, "percent_defensive_third"),
      percentNeutralThird: numberAt(p, "percent_neutral_third"),
      percentOffensiveThird: numberAt(p, "percent_offensive_third"),
      percentBehindBall: numberAt(p, "percent_behind_ball"),
      percentMostBack: numberAt(p, "percent_most_back"),
      percentMostForward: numberAt(p, "percent_most_forward"),
      percentClosestToBall: numberAt(p, "percent_closest_to_ball"),
    },
    demo: { inflicted: numberAt(d, "inflicted"), taken: numberAt(d, "taken") },
  };
}
