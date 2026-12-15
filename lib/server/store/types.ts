import type { DataMode, MatchDetail, PlayerKey, PlayerMatch, RankSnapshot, SquadPlayer, SyncOutcome } from "@/lib/domain";

/** A player match plus the key that collapses duplicate uploads of one game. */
export type StoredMatch = { matchKey: string; match: PlayerMatch };

/** A replay whose detail we fetched, or one ballchasing could not process. */
export type StoredReplay = { status: "ok"; detail: MatchDetail } | { status: "failed" };

export type ReplayWrite = { replayId: string; replay: StoredReplay; fetchedAt: string };

export type SyncClaim = { ok: true } | { ok: false; claimedAt: string };

/**
 * Persistence. Every method is scoped by mode so demo and live rows never mix,
 * and every write is an upsert so a repeated or half-finished sync converges.
 */
export interface Store {
  readonly kind: "neon" | "memory";

  listSquad(mode: DataMode): Promise<SquadPlayer[]>;
  getSquadPlayer(mode: DataMode, key: PlayerKey): Promise<SquadPlayer | null>;
  /** Adds the player, or refreshes the name of an existing one. Returns the stored row. */
  addSquadPlayer(mode: DataMode, player: Pick<SquadPlayer, "key" | "platform" | "platformId" | "name" | "addedAt">): Promise<SquadPlayer>;
  /** Removes the squad row only; synced matches stay so re-adding is instant. */
  removeSquadPlayer(mode: DataMode, key: PlayerKey): Promise<boolean>;

  /**
   * Atomically marks a sync as started unless another started less than
   * `cooldownMs` before `now`. A crashed sync's claim simply expires.
   */
  claimSync(mode: DataMode, key: PlayerKey, now: string, cooldownMs: number): Promise<SyncClaim>;
  finishSync(mode: DataMode, key: PlayerKey, outcome: SyncOutcome): Promise<void>;

  /**
   * Inserts or updates matches; returns how many were new. A row keeps its
   * first-seen replay id (duplicate uploads do not flip it), and a detail row
   * is never downgraded back to list data.
   */
  upsertMatches(mode: DataMode, rows: readonly StoredMatch[]): Promise<number>;
  /** Newest first. */
  listMatches(mode: DataMode, keys: readonly PlayerKey[]): Promise<StoredMatch[]>;

  getReplays(mode: DataMode, replayIds: readonly string[]): Promise<Map<string, StoredReplay>>;
  putReplays(mode: DataMode, rows: readonly ReplayWrite[]): Promise<void>;

  addRankSnapshot(mode: DataMode, snapshot: RankSnapshot): Promise<void>;
  listRankSnapshots(mode: DataMode, keys: readonly PlayerKey[]): Promise<RankSnapshot[]>;

  cacheGet<T>(key: string): Promise<T | null>;
  cachePut(key: string, value: unknown, ttlSeconds: number): Promise<void>;
}

/** Keeps the first row per (player, match key): one upsert may not touch a row twice. */
export function uniqueRows(rows: readonly StoredMatch[]): StoredMatch[] {
  const seen = new Set<string>();
  return rows.filter((r) => {
    const id = `${r.match.playerKey}\u0000${r.matchKey}`;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/** Whether an incoming row should replace the stored one. */
export function shouldReplace(existing: StoredMatch, incoming: StoredMatch): boolean {
  if (existing.match.replayId !== incoming.match.replayId) return false;
  return !(existing.match.statsSource === "detail" && incoming.match.statsSource === "list");
}
