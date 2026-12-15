import type { PotetoPhraseId } from "./poteto";

/**
 * The domain contract. Every layer speaks these types: the ballchasing
 * parser produces them, the store persists them, analytics reads them, the
 * UI renders them. Raw ballchasing JSON never leaves lib/server/ballchasing.
 */

export const PLATFORMS = {
  epic: { label: "Epic", short: "EPIC" },
  steam: { label: "Steam", short: "STEAM" },
  ps4: { label: "PlayStation", short: "PSN" },
  xbox: { label: "Xbox", short: "XBOX" },
  switch: { label: "Switch", short: "NSW" },
} as const;

export type Platform = keyof typeof PLATFORMS;

export function isPlatform(value: string): value is Platform {
  return Object.hasOwn(PLATFORMS, value);
}

/** `${platform}:${id}`, exactly the form ballchasing's `player-id` filter takes. */
export type PlayerKey = string & { readonly __brand: "PlayerKey" };

export function toPlayerKey(platform: Platform, id: string): PlayerKey {
  return `${platform}:${id}` as PlayerKey;
}

export function parsePlayerKey(raw: string): { platform: Platform; id: string } | null {
  const sep = raw.indexOf(":");
  if (sep <= 0 || sep === raw.length - 1) return null;
  const platform = raw.slice(0, sep);
  return isPlatform(platform) ? { platform, id: raw.slice(sep + 1) } : null;
}

/** Where data comes from. Demo rows and live rows never mix. */
export type DataMode = "live" | "demo";

// ---------------------------------------------------------------------------
// Playlists: one registry instead of switch statements across the UI.

export type PlaylistGroup = "ranked" | "extra" | "casual";

export const PLAYLISTS = {
  "ranked-duels": { label: "Ranked Duel 1v1", short: "1s", group: "ranked", teamSize: 1, order: 1 },
  "ranked-doubles": { label: "Ranked Doubles 2v2", short: "2s", group: "ranked", teamSize: 2, order: 2 },
  "ranked-standard": { label: "Ranked Standard 3v3", short: "3s", group: "ranked", teamSize: 3, order: 3 },
  "ranked-solo-standard": { label: "Ranked Solo Standard", short: "Solo 3s", group: "ranked", teamSize: 3, order: 4 },
  "ranked-hoops": { label: "Hoops", short: "Hoops", group: "extra", teamSize: 2, order: 10 },
  "ranked-rumble": { label: "Rumble", short: "Rumble", group: "extra", teamSize: 3, order: 11 },
  "ranked-dropshot": { label: "Dropshot", short: "Dropshot", group: "extra", teamSize: 3, order: 12 },
  "ranked-snowday": { label: "Snow Day", short: "Snow Day", group: "extra", teamSize: 3, order: 13 },
  tournament: { label: "Tournament", short: "Tourney", group: "extra", teamSize: 3, order: 14 },
  "unranked-duels": { label: "Casual Duel", short: "Cas 1s", group: "casual", teamSize: 1, order: 20 },
  "unranked-doubles": { label: "Casual Doubles", short: "Cas 2s", group: "casual", teamSize: 2, order: 21 },
  "unranked-standard": { label: "Casual Standard", short: "Cas 3s", group: "casual", teamSize: 3, order: 22 },
  "unranked-chaos": { label: "Casual Chaos", short: "Chaos", group: "casual", teamSize: 4, order: 23 },
  hoops: { label: "Casual Hoops", short: "Cas Hoops", group: "casual", teamSize: 2, order: 24 },
  rumble: { label: "Casual Rumble", short: "Cas Rumble", group: "casual", teamSize: 3, order: 25 },
  dropshot: { label: "Casual Dropshot", short: "Cas Dropshot", group: "casual", teamSize: 3, order: 26 },
  snowday: { label: "Casual Snow Day", short: "Cas Snow Day", group: "casual", teamSize: 3, order: 27 },
  heatseeker: { label: "Heatseeker", short: "Heatseeker", group: "casual", teamSize: 2, order: 28 },
  private: { label: "Private Match", short: "Private", group: "casual", teamSize: 3, order: 40 },
} as const satisfies Record<
  string,
  { label: string; short: string; group: PlaylistGroup; teamSize: number; order: number }
>;

/** Playlists we track. Replays in any other ballchasing playlist are skipped at the boundary. */
export type PlaylistId = keyof typeof PLAYLISTS;

export function isPlaylistId(value: string): value is PlaylistId {
  return Object.hasOwn(PLAYLISTS, value);
}

// ---------------------------------------------------------------------------
// Ranks. ballchasing gives tier (0 unranked .. 22 SSL) and division (1..4).
// It does not expose MMR, so the app charts a "rank score" derived from both.

export const RANK_TIERS = [
  { tier: 0, name: "Unranked", family: "unranked" },
  { tier: 1, name: "Bronze I", family: "bronze" },
  { tier: 2, name: "Bronze II", family: "bronze" },
  { tier: 3, name: "Bronze III", family: "bronze" },
  { tier: 4, name: "Silver I", family: "silver" },
  { tier: 5, name: "Silver II", family: "silver" },
  { tier: 6, name: "Silver III", family: "silver" },
  { tier: 7, name: "Gold I", family: "gold" },
  { tier: 8, name: "Gold II", family: "gold" },
  { tier: 9, name: "Gold III", family: "gold" },
  { tier: 10, name: "Platinum I", family: "platinum" },
  { tier: 11, name: "Platinum II", family: "platinum" },
  { tier: 12, name: "Platinum III", family: "platinum" },
  { tier: 13, name: "Diamond I", family: "diamond" },
  { tier: 14, name: "Diamond II", family: "diamond" },
  { tier: 15, name: "Diamond III", family: "diamond" },
  { tier: 16, name: "Champion I", family: "champion" },
  { tier: 17, name: "Champion II", family: "champion" },
  { tier: 18, name: "Champion III", family: "champion" },
  { tier: 19, name: "Grand Champion I", family: "grand-champion" },
  { tier: 20, name: "Grand Champion II", family: "grand-champion" },
  { tier: 21, name: "Grand Champion III", family: "grand-champion" },
  { tier: 22, name: "Supersonic Legend", family: "ssl" },
] as const;

export type RankTier = (typeof RANK_TIERS)[number]["tier"];
export type RankFamily = (typeof RANK_TIERS)[number]["family"];

export type Rank = {
  tier: RankTier;
  /** 1..4, null when the source omits it (SSL, unranked). */
  division: number | null;
};

/** Monotonic ladder position: tier * 4 + (division - 1). Unranked is 0. */
export function rankScore(rank: Rank): number {
  return rank.tier === 0 ? 0 : rank.tier * 4 + ((rank.division ?? 1) - 1);
}

export function rankName(rank: Rank): string {
  const tier = RANK_TIERS[rank.tier].name;
  return rank.division && rank.tier !== 0 && rank.tier !== 22 ? `${tier} · Div ${rank.division}` : tier;
}

// ---------------------------------------------------------------------------
// Match-level stats for one player. Deep groups are null when the replay was
// only seen in a list response (no detail fetched yet) or the source lacks them.

export type CoreStats = {
  score: number;
  goals: number;
  assists: number;
  saves: number;
  shots: number;
  mvp: boolean;
};

export type BoostStats = {
  /** Boost used per minute. */
  bpm: number;
  avgAmount: number;
  amountCollected: number;
  amountStolen: number;
  percentZeroBoost: number;
  percentFullBoost: number;
  amountOverfill: number;
};

export type MovementStats = {
  /** Unreal units per second. */
  avgSpeed: number;
  totalDistance: number;
  percentSupersonic: number;
  percentGround: number;
  percentLowAir: number;
  percentHighAir: number;
  powerslideCount: number;
};

export type PositioningStats = {
  avgDistanceToBall: number;
  percentDefensiveThird: number;
  percentNeutralThird: number;
  percentOffensiveThird: number;
  percentBehindBall: number;
  percentMostBack: number;
  percentMostForward: number;
  percentClosestToBall: number;
};

export type DemoStats = { inflicted: number; taken: number };

export type DeepStats = {
  boost: BoostStats;
  movement: MovementStats;
  positioning: PositioningStats;
  demo: DemoStats;
};

export type TeamColor = "blue" | "orange";
export type MatchResult = "win" | "loss";

/** One player's view of one replay. The unit every chart and insight is built from. */
export type PlayerMatch = {
  replayId: string;
  playerKey: PlayerKey;
  /** ISO-8601 time the game was played. */
  playedAt: string;
  playlist: PlaylistId;
  /** ballchasing season code: "f1".."fN" for free-to-play seasons, "1".."14" legacy. */
  season: string;
  durationSeconds: number;
  overtime: boolean;
  team: TeamColor;
  result: MatchResult;
  teamGoals: number;
  opponentGoals: number;
  /** Sum of in-game scores on the player's team (from the replay list), for carry index. */
  teamScore: number;
  /** Players on the player's team, the player included. */
  teamSize: number;
  /** Player's rank when the replay was recorded, ranked playlists only. */
  rank: Rank | null;
  /**
   * "list": only score and mvp in `core` are real (goals, assists, saves, shots read 0) and `deep` is null.
   * "detail": the replay's stats were fetched, so every `core` counter is real.
   */
  statsSource: "list" | "detail";
  core: CoreStats;
  deep: DeepStats | null;
  /** Other players in the game, for squad overlap (played with / against). */
  teammates: PlayerKey[];
  opponents: PlayerKey[];
};

/** A squad member as stored. */
export type SquadPlayer = {
  key: PlayerKey;
  platform: Platform;
  platformId: string;
  name: string;
  addedAt: string;
  lastSyncedAt: string | null;
  lastSync: SyncOutcome | null;
};

export type SyncOutcome =
  | { status: "ok"; at: string; newReplays: number; detailsFetched: number }
  | { status: "partial"; at: string; newReplays: number; detailsFetched: number; reason: string }
  | { status: "error"; at: string; reason: string };

/** Search result: a distinct player aggregated from replay list results. */
export type PlayerCandidate = {
  key: PlayerKey;
  platform: Platform;
  platformId: string;
  name: string;
  /** Most recent rank seen across the sampled replays, any ranked playlist. */
  lastSeenRank: Rank | null;
  lastSeenPlaylist: PlaylistId | null;
  lastSeenAt: string;
  /** Replays in the sampled pages that include this player. */
  replayCount: number;
  inSquad: boolean;
};

/** Stored each sync so rank history accrues even beyond replay retention. */
export type RankSnapshot = {
  playerKey: PlayerKey;
  takenAt: string;
  ranks: Partial<Record<PlaylistId, Rank>>;
  matchCount: number;
};

/** Full match view for the match detail page. */
export type MatchDetail = {
  replayId: string;
  ballchasingUrl: string;
  playedAt: string;
  playlist: PlaylistId;
  season: string;
  mapName: string;
  durationSeconds: number;
  overtime: boolean;
  teams: Record<TeamColor, { goals: number; players: MatchParticipant[] }>;
};

export type MatchParticipant = {
  key: PlayerKey;
  name: string;
  inSquad: boolean;
  rank: Rank | null;
  core: CoreStats;
  deep: DeepStats | null;
};

// ---------------------------------------------------------------------------
// Insights: generated by lib/analytics, rendered as cards.


export type InsightKind =
  | "tilt"
  | "session-decay"
  | "best-playlist"
  | "trend-up"
  | "trend-down"
  | "saves-leader"
  | "clutch"
  | "carry"
  | "streak";

export type Insight = {
  id: string;
  kind: InsightKind;
  tone: "good" | "bad" | "neutral";
  /** Short headline, e.g. "Tilt warning". */
  title: string;
  /** One or two sentences with the evidence, e.g. "Lost 4 straight in 2s tonight." */
  body: string;
  /** Headline number for the card, already formatted, e.g. "1.34×". */
  metric?: string;
  playerKey?: PlayerKey;
  /** Optional verified poteto phrase used as the card's kicker. */
  phrase?: PotetoPhraseId;
};
