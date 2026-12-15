import type { DataMode, PlayerKey, RankSnapshot, SquadPlayer, SyncOutcome } from "@/lib/domain";
import { shouldReplace, uniqueRows, type ReplayWrite, type Store, type StoredMatch, type StoredReplay, type SyncClaim } from "./types";

type ModeData = {
  squad: Map<PlayerKey, SquadPlayer & { claimedAt: string | null }>;
  matches: Map<string, StoredMatch>;
  replays: Map<string, StoredReplay>;
  snapshots: RankSnapshot[];
};

/** In-process store for tests and local runs without DATABASE_URL. */
export class MemoryStore implements Store {
  readonly kind = "memory" as const;
  private readonly modes = new Map<DataMode, ModeData>();
  private readonly cache = new Map<string, { value: unknown; expiresAt: number }>();

  private data(mode: DataMode): ModeData {
    let d = this.modes.get(mode);
    if (!d) {
      d = { squad: new Map(), matches: new Map(), replays: new Map(), snapshots: [] };
      this.modes.set(mode, d);
    }
    return d;
  }

  async listSquad(mode: DataMode): Promise<SquadPlayer[]> {
    return [...this.data(mode).squad.values()]
      .map(publicPlayer)
      .sort((a, b) => a.addedAt.localeCompare(b.addedAt) || a.key.localeCompare(b.key));
  }

  async getSquadPlayer(mode: DataMode, key: PlayerKey): Promise<SquadPlayer | null> {
    const row = this.data(mode).squad.get(key);
    return row ? publicPlayer(row) : null;
  }

  async addSquadPlayer(
    mode: DataMode,
    player: Pick<SquadPlayer, "key" | "platform" | "platformId" | "name" | "addedAt">,
  ): Promise<SquadPlayer> {
    const squad = this.data(mode).squad;
    const existing = squad.get(player.key);
    const row = existing
      ? { ...existing, name: player.name }
      : { ...player, lastSyncedAt: null, lastSync: null, claimedAt: null };
    squad.set(player.key, row);
    return publicPlayer(row);
  }

  async removeSquadPlayer(mode: DataMode, key: PlayerKey): Promise<boolean> {
    return this.data(mode).squad.delete(key);
  }

  async claimSync(mode: DataMode, key: PlayerKey, now: string, cooldownMs: number): Promise<SyncClaim> {
    const row = this.data(mode).squad.get(key);
    if (!row) return { ok: false, claimedAt: now };
    if (row.claimedAt && Date.parse(row.claimedAt) > Date.parse(now) - cooldownMs) {
      return { ok: false, claimedAt: row.claimedAt };
    }
    row.claimedAt = now;
    return { ok: true };
  }

  async finishSync(mode: DataMode, key: PlayerKey, outcome: SyncOutcome): Promise<void> {
    const row = this.data(mode).squad.get(key);
    if (!row) return;
    row.lastSync = outcome;
    if (outcome.status !== "error") row.lastSyncedAt = outcome.at;
  }

  async upsertMatches(mode: DataMode, rows: readonly StoredMatch[]): Promise<number> {
    const matches = this.data(mode).matches;
    let inserted = 0;
    for (const row of uniqueRows(rows)) {
      const id = `${row.match.playerKey}\u0000${row.matchKey}`;
      const existing = matches.get(id);
      if (!existing) {
        inserted++;
        matches.set(id, structuredClone(row));
      } else if (shouldReplace(existing, row)) {
        matches.set(id, structuredClone(row));
      }
    }
    return inserted;
  }

  async listMatches(mode: DataMode, keys: readonly PlayerKey[]): Promise<StoredMatch[]> {
    const wanted = new Set(keys);
    return [...this.data(mode).matches.values()]
      .filter((r) => wanted.has(r.match.playerKey))
      .map((r) => structuredClone(r))
      .sort((a, b) => b.match.playedAt.localeCompare(a.match.playedAt));
  }

  async getReplays(mode: DataMode, replayIds: readonly string[]): Promise<Map<string, StoredReplay>> {
    const replays = this.data(mode).replays;
    const out = new Map<string, StoredReplay>();
    for (const id of replayIds) {
      const r = replays.get(id);
      if (r) out.set(id, structuredClone(r));
    }
    return out;
  }

  async putReplays(mode: DataMode, rows: readonly ReplayWrite[]): Promise<void> {
    for (const { replayId, replay } of rows) this.data(mode).replays.set(replayId, structuredClone(replay));
  }

  async addRankSnapshot(mode: DataMode, snapshot: RankSnapshot): Promise<void> {
    const list = this.data(mode).snapshots;
    const i = list.findIndex((s) => s.playerKey === snapshot.playerKey && s.takenAt === snapshot.takenAt);
    if (i >= 0) list[i] = structuredClone(snapshot);
    else list.push(structuredClone(snapshot));
  }

  async listRankSnapshots(mode: DataMode, keys: readonly PlayerKey[]): Promise<RankSnapshot[]> {
    const wanted = new Set(keys);
    return this.data(mode)
      .snapshots.filter((s) => wanted.has(s.playerKey))
      .map((s) => structuredClone(s))
      .sort((a, b) => a.takenAt.localeCompare(b.takenAt));
  }

  async cacheGet<T>(key: string): Promise<T | null> {
    const hit = this.cache.get(key);
    if (!hit || hit.expiresAt <= Date.now()) return null;
    return structuredClone(hit.value) as T;
  }

  async cachePut(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    this.cache.set(key, { value: structuredClone(value), expiresAt: Date.now() + ttlSeconds * 1000 });
  }
}

function publicPlayer(row: SquadPlayer & { claimedAt: string | null }): SquadPlayer {
  const { key, platform, platformId, name, addedAt, lastSyncedAt, lastSync } = row;
  return structuredClone({ key, platform, platformId, name, addedAt, lastSyncedAt, lastSync });
}
