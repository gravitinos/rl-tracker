import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import type { DataMode, PlayerKey, PlayerMatch, RankSnapshot, SquadPlayer, SyncOutcome } from "@/lib/domain";
import { uniqueRows, type ReplayWrite, type Store, type StoredMatch, type StoredReplay, type SyncClaim } from "./types";

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS squad_players (
    mode text NOT NULL,
    player_key text NOT NULL,
    platform text NOT NULL,
    platform_id text NOT NULL,
    name text NOT NULL,
    added_at timestamptz NOT NULL,
    last_synced_at timestamptz,
    last_sync jsonb,
    sync_claimed_at timestamptz,
    PRIMARY KEY (mode, player_key)
  )`,
  `CREATE TABLE IF NOT EXISTS player_matches (
    mode text NOT NULL,
    player_key text NOT NULL,
    match_key text NOT NULL,
    replay_id text NOT NULL,
    played_at timestamptz NOT NULL,
    playlist text NOT NULL,
    season text NOT NULL,
    stats_source text NOT NULL,
    data jsonb NOT NULL,
    PRIMARY KEY (mode, player_key, match_key)
  )`,
  `CREATE INDEX IF NOT EXISTS player_matches_by_time ON player_matches (mode, player_key, played_at DESC)`,
  `CREATE TABLE IF NOT EXISTS replays (
    mode text NOT NULL,
    replay_id text NOT NULL,
    status text NOT NULL,
    detail jsonb,
    fetched_at timestamptz NOT NULL,
    PRIMARY KEY (mode, replay_id)
  )`,
  `CREATE TABLE IF NOT EXISTS rank_snapshots (
    mode text NOT NULL,
    player_key text NOT NULL,
    taken_at timestamptz NOT NULL,
    ranks jsonb NOT NULL,
    match_count integer NOT NULL,
    PRIMARY KEY (mode, player_key, taken_at)
  )`,
  `CREATE TABLE IF NOT EXISTS api_cache (
    key text PRIMARY KEY,
    value jsonb NOT NULL,
    expires_at timestamptz NOT NULL
  )`,
];

type Row = Record<string, unknown>;

/** Neon Postgres over HTTP. The schema is created on first use, once per instance. */
export class NeonStore implements Store {
  readonly kind = "neon" as const;
  private readonly sql: NeonQueryFunction<false, false>;
  private schemaReady: Promise<void> | null = null;

  constructor(databaseUrl: string) {
    this.sql = neon(databaseUrl);
  }

  private ensureSchema(): Promise<void> {
    this.schemaReady ??= this.sql
      .transaction(SCHEMA.map((statement) => this.sql.query(statement)))
      .then(() => undefined)
      .catch((error: unknown) => {
        this.schemaReady = null;
        throw error;
      });
    return this.schemaReady;
  }

  private async query(text: string, params: unknown[] = []): Promise<Row[]> {
    await this.ensureSchema();
    return (await this.sql.query(text, params)) as Row[];
  }

  async listSquad(mode: DataMode): Promise<SquadPlayer[]> {
    const rows = await this.query(
      `SELECT * FROM squad_players WHERE mode = $1 ORDER BY added_at, player_key`,
      [mode],
    );
    return rows.map(toSquadPlayer);
  }

  async getSquadPlayer(mode: DataMode, key: PlayerKey): Promise<SquadPlayer | null> {
    const rows = await this.query(`SELECT * FROM squad_players WHERE mode = $1 AND player_key = $2`, [mode, key]);
    return rows[0] ? toSquadPlayer(rows[0]) : null;
  }

  async addSquadPlayer(
    mode: DataMode,
    p: Pick<SquadPlayer, "key" | "platform" | "platformId" | "name" | "addedAt">,
  ): Promise<SquadPlayer> {
    const rows = await this.query(
      `INSERT INTO squad_players (mode, player_key, platform, platform_id, name, added_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (mode, player_key) DO UPDATE SET name = EXCLUDED.name
       RETURNING *`,
      [mode, p.key, p.platform, p.platformId, p.name, p.addedAt],
    );
    return toSquadPlayer(rows[0]);
  }

  async removeSquadPlayer(mode: DataMode, key: PlayerKey): Promise<boolean> {
    const rows = await this.query(
      `DELETE FROM squad_players WHERE mode = $1 AND player_key = $2 RETURNING player_key`,
      [mode, key],
    );
    return rows.length > 0;
  }

  async claimSync(mode: DataMode, key: PlayerKey, now: string, cooldownMs: number): Promise<SyncClaim> {
    const claimed = await this.query(
      `UPDATE squad_players SET sync_claimed_at = $3::timestamptz
       WHERE mode = $1 AND player_key = $2
         AND (sync_claimed_at IS NULL OR sync_claimed_at <= $3::timestamptz - make_interval(secs => $4))
       RETURNING player_key`,
      [mode, key, now, cooldownMs / 1000],
    );
    if (claimed.length > 0) return { ok: true };
    const rows = await this.query(
      `SELECT sync_claimed_at FROM squad_players WHERE mode = $1 AND player_key = $2`,
      [mode, key],
    );
    const at = rows[0]?.sync_claimed_at;
    return { ok: false, claimedAt: at ? iso(at) : now };
  }

  async finishSync(mode: DataMode, key: PlayerKey, outcome: SyncOutcome): Promise<void> {
    await this.query(
      `UPDATE squad_players
       SET last_sync = $3::jsonb,
           last_synced_at = CASE WHEN $4::boolean THEN $5::timestamptz ELSE last_synced_at END
       WHERE mode = $1 AND player_key = $2`,
      [mode, key, JSON.stringify(outcome), outcome.status !== "error", outcome.at],
    );
  }

  async upsertMatches(mode: DataMode, rows: readonly StoredMatch[]): Promise<number> {
    const unique = uniqueRows(rows);
    if (unique.length === 0) return 0;
    const records = unique.map(({ matchKey, match }) => ({
      player_key: match.playerKey,
      match_key: matchKey,
      replay_id: match.replayId,
      played_at: match.playedAt,
      playlist: match.playlist,
      season: match.season,
      stats_source: match.statsSource,
      data: match,
    }));
    const result = await this.query(
      `INSERT INTO player_matches (mode, player_key, match_key, replay_id, played_at, playlist, season, stats_source, data)
       SELECT $1, x.player_key, x.match_key, x.replay_id, x.played_at::timestamptz, x.playlist, x.season, x.stats_source, x.data
       FROM jsonb_to_recordset($2::jsonb) AS x(
         player_key text, match_key text, replay_id text, played_at text,
         playlist text, season text, stats_source text, data jsonb
       )
       ON CONFLICT (mode, player_key, match_key) DO UPDATE
         SET data = EXCLUDED.data, stats_source = EXCLUDED.stats_source, played_at = EXCLUDED.played_at
         WHERE player_matches.replay_id = EXCLUDED.replay_id
           AND NOT (player_matches.stats_source = 'detail' AND EXCLUDED.stats_source = 'list')
       RETURNING (xmax = 0) AS inserted`,
      [mode, JSON.stringify(records)],
    );
    return result.filter((r) => r.inserted === true).length;
  }

  async listMatches(mode: DataMode, keys: readonly PlayerKey[]): Promise<StoredMatch[]> {
    if (keys.length === 0) return [];
    const rows = await this.query(
      `SELECT match_key, data FROM player_matches
       WHERE mode = $1 AND player_key = ANY($2::text[]) ORDER BY played_at DESC`,
      [mode, keys],
    );
    return rows.map((r) => ({ matchKey: String(r.match_key), match: r.data as PlayerMatch }));
  }

  async getReplays(mode: DataMode, replayIds: readonly string[]): Promise<Map<string, StoredReplay>> {
    const out = new Map<string, StoredReplay>();
    if (replayIds.length === 0) return out;
    const rows = await this.query(
      `SELECT replay_id, status, detail FROM replays WHERE mode = $1 AND replay_id = ANY($2::text[])`,
      [mode, replayIds],
    );
    for (const r of rows) {
      out.set(
        String(r.replay_id),
        r.status === "ok" ? { status: "ok", detail: r.detail as StoredReplayDetail } : { status: "failed" },
      );
    }
    return out;
  }

  async putReplays(mode: DataMode, rows: readonly ReplayWrite[]): Promise<void> {
    const latest = new Map(rows.map((r) => [r.replayId, r]));
    if (latest.size === 0) return;
    const records = [...latest.values()].map(({ replayId, replay, fetchedAt }) => ({
      replay_id: replayId,
      status: replay.status,
      detail: replay.status === "ok" ? replay.detail : null,
      fetched_at: fetchedAt,
    }));
    await this.query(
      `INSERT INTO replays (mode, replay_id, status, detail, fetched_at)
       SELECT $1, x.replay_id, x.status, x.detail, x.fetched_at::timestamptz
       FROM jsonb_to_recordset($2::jsonb) AS x(replay_id text, status text, detail jsonb, fetched_at text)
       ON CONFLICT (mode, replay_id) DO UPDATE
         SET status = EXCLUDED.status, detail = EXCLUDED.detail, fetched_at = EXCLUDED.fetched_at`,
      [mode, JSON.stringify(records)],
    );
  }

  async addRankSnapshot(mode: DataMode, s: RankSnapshot): Promise<void> {
    await this.query(
      `INSERT INTO rank_snapshots (mode, player_key, taken_at, ranks, match_count)
       VALUES ($1, $2, $3, $4::jsonb, $5)
       ON CONFLICT (mode, player_key, taken_at) DO UPDATE
         SET ranks = EXCLUDED.ranks, match_count = EXCLUDED.match_count`,
      [mode, s.playerKey, s.takenAt, JSON.stringify(s.ranks), s.matchCount],
    );
  }

  async listRankSnapshots(mode: DataMode, keys: readonly PlayerKey[]): Promise<RankSnapshot[]> {
    if (keys.length === 0) return [];
    const rows = await this.query(
      `SELECT player_key, taken_at, ranks, match_count FROM rank_snapshots
       WHERE mode = $1 AND player_key = ANY($2::text[]) ORDER BY taken_at`,
      [mode, keys],
    );
    return rows.map((r) => ({
      playerKey: r.player_key as PlayerKey,
      takenAt: iso(r.taken_at),
      ranks: r.ranks as RankSnapshot["ranks"],
      matchCount: Number(r.match_count),
    }));
  }

  async cacheGet<T>(key: string): Promise<T | null> {
    const rows = await this.query(`SELECT value FROM api_cache WHERE key = $1 AND expires_at > now()`, [key]);
    return rows[0] ? (rows[0].value as T) : null;
  }

  async cachePut(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    await this.query(
      `INSERT INTO api_cache (key, value, expires_at) VALUES ($1, $2::jsonb, now() + make_interval(secs => $3))
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, expires_at = EXCLUDED.expires_at`,
      [key, JSON.stringify(value), ttlSeconds],
    );
  }
}

type StoredReplayDetail = Extract<StoredReplay, { status: "ok" }>["detail"];

function iso(value: unknown): string {
  return value instanceof Date ? value.toISOString() : new Date(String(value)).toISOString();
}

function toSquadPlayer(r: Row): SquadPlayer {
  return {
    key: r.player_key as PlayerKey,
    platform: r.platform as SquadPlayer["platform"],
    platformId: String(r.platform_id),
    name: String(r.name),
    addedAt: iso(r.added_at),
    lastSyncedAt: r.last_synced_at ? iso(r.last_synced_at) : null,
    lastSync: (r.last_sync as SyncOutcome | null) ?? null,
  };
}
