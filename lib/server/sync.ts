/**
 * Sync: pull a squad player's replays from the source into the store.
 *
 * Every step is derived from what is already stored, so a sync that runs
 * twice, overlaps another, or dies halfway converges on the next run:
 * 1. list replays newer than the latest stored match and upsert them from list data;
 * 2. fill in details for stored list-only matches, newest first, within a budget;
 * 3. snapshot the latest rank per playlist.
 */
import {
  type DataMode,
  type PlayerKey,
  type PlaylistId,
  type Rank,
  type SyncOutcome,
} from "@/lib/domain";
import { BallchasingError } from "./ballchasing/client";
import { matchFromDetail, matchFromListing, parseReplayDetail, parseReplayList } from "./ballchasing/parse";
import type { ReplaySource } from "./source";
import type { ReplayWrite, Store, StoredMatch } from "./store";

export type SyncDeps = { mode: DataMode; store: Store; source: ReplaySource; now: () => Date };

export const SYNC_COOLDOWN_MS = 90_000;
export const REPLAY_LIST_LIMIT = 150;
const WRITE_BATCH = 25;

export type SyncOptions = {
  /** Skip the cooldown (cron). */
  force?: boolean;
  /** Cap replay detail fetches below the source's budget, e.g. for a quick first sync. */
  detailLimit?: number;
  /** Epoch ms after which no new detail fetch starts. */
  deadline?: number;
};

/** What the UI toasts after "Sync now". */
export type SyncResult =
  | { status: "synced"; key: PlayerKey; name: string; outcome: SyncOutcome; message: string }
  | { status: "cooldown"; key: PlayerKey; name: string; retryInSeconds: number; message: string }
  | { status: "not-in-squad"; key: PlayerKey; message: string };

export async function syncPlayer(deps: SyncDeps, key: PlayerKey, options: SyncOptions = {}): Promise<SyncResult> {
  const { mode, store } = deps;
  const player = await store.getSquadPlayer(mode, key);
  if (!player) return { status: "not-in-squad", key, message: "That player is not in the squad." };

  const startedAt = deps.now();
  const claim = await store.claimSync(mode, key, startedAt.toISOString(), options.force ? 0 : SYNC_COOLDOWN_MS);
  if (!claim.ok) {
    const elapsed = startedAt.getTime() - Date.parse(claim.claimedAt);
    const retryInSeconds = Math.max(1, Math.ceil((SYNC_COOLDOWN_MS - elapsed) / 1000));
    return {
      status: "cooldown",
      key,
      name: player.name,
      retryInSeconds,
      message: `${player.name} synced moments ago. Try again in ${retryInSeconds}s.`,
    };
  }

  const outcome = await runSync(deps, key, options).catch(
    (error: unknown): SyncOutcome => ({ status: "error", at: deps.now().toISOString(), reason: describeError(error) }),
  );
  await store.finishSync(mode, key, outcome);
  return { status: "synced", key, name: player.name, outcome, message: outcomeMessage(player.name, outcome) };
}

async function runSync(deps: SyncDeps, key: PlayerKey, options: SyncOptions): Promise<SyncOutcome> {
  const { mode, store, source } = deps;

  // 1. New replays from the list, incremental from the latest stored game.
  const stored = await store.listMatches(mode, [key]);
  const latest = stored[0]?.match.playedAt;
  const listings = parseReplayList(
    await source.listReplays({ playerId: key, playedAfter: latest, limit: REPLAY_LIST_LIMIT }),
  );
  const known = await store.getReplays(mode, listings.map((l) => l.replayId));
  const listed = listings.flatMap((listing): StoredMatch[] => {
    const replay = known.get(listing.replayId);
    const match = replay?.status === "ok" ? matchFromDetail(replay.detail, key) : matchFromListing(listing, key);
    return match ? [{ matchKey: listing.matchKey, match }] : [];
  });
  const newReplays = await store.upsertMatches(mode, listed);

  // 2. Details for list-only matches, newest first.
  const all = await store.listMatches(mode, [key]);
  const pending = all.filter((r) => r.match.statsSource === "list");
  const replays = await store.getReplays(mode, pending.map((r) => r.match.replayId));
  const budget = Math.min(source.detailBudget, options.detailLimit ?? Infinity);
  let detailsFetched = 0;
  let processing = 0;
  let unfetched = 0;
  let stopReason: string | null = null;
  let upgraded: StoredMatch[] = [];
  let fetched: ReplayWrite[] = [];
  // Writes go out in batches, so a crash loses at most one batch of fetched details.
  const flush = async () => {
    await store.putReplays(mode, fetched);
    await store.upsertMatches(mode, upgraded);
    fetched = [];
    upgraded = [];
  };

  for (const row of pending) {
    const id = row.match.replayId;
    const cached = replays.get(id);
    if (cached?.status === "failed") continue;
    if (cached?.status === "ok") {
      const match = matchFromDetail(cached.detail, key);
      if (match) upgraded.push({ matchKey: row.matchKey, match });
      continue;
    }
    if (!stopReason && detailsFetched >= budget) stopReason = `Fetched the per-sync limit of ${budget} replay details`;
    if (!stopReason && options.deadline !== undefined && deps.now().getTime() >= options.deadline) {
      stopReason = "Ran out of time for this sync";
    }
    if (stopReason) {
      unfetched++;
      continue;
    }
    try {
      const parsed = parseReplayDetail(await source.getReplay(id));
      detailsFetched++;
      const fetchedAt = deps.now().toISOString();
      if (parsed.status === "pending") {
        processing++;
      } else if (parsed.status === "unusable") {
        fetched.push({ replayId: id, replay: { status: "failed" }, fetchedAt });
      } else {
        fetched.push({ replayId: id, replay: parsed, fetchedAt });
        const match = matchFromDetail(parsed.detail, key);
        if (match) upgraded.push({ matchKey: row.matchKey, match });
      }
      if (fetched.length >= WRITE_BATCH) await flush();
    } catch (error) {
      if (error instanceof BallchasingError && error.kind === "not-found") {
        fetched.push({ replayId: id, replay: { status: "failed" }, fetchedAt: deps.now().toISOString() });
        continue;
      }
      unfetched++;
      stopReason =
        error instanceof BallchasingError && error.kind === "rate-limited"
          ? "Hit the ballchasing rate limit"
          : describeError(error);
    }
  }
  await flush();

  // 3. Rank snapshot from the newest ranked game per playlist.
  const ranks: Partial<Record<PlaylistId, Rank>> = {};
  for (const { match } of all) {
    if (match.rank && !ranks[match.playlist]) ranks[match.playlist] = match.rank;
  }
  const at = deps.now().toISOString();
  if (Object.keys(ranks).length > 0) {
    await store.addRankSnapshot(mode, { playerKey: key, takenAt: at, ranks, matchCount: all.length });
  }

  const reasons = [
    ...(unfetched > 0 ? [`${stopReason}; ${unfetched} replays still need full stats and will fill in next sync`] : []),
    ...(processing > 0 ? [`${processing} replays are still processing on ballchasing`] : []),
  ];
  return reasons.length > 0
    ? { status: "partial", at, newReplays, detailsFetched, reason: reasons.join(". ") + "." }
    : { status: "ok", at, newReplays, detailsFetched };
}

function describeError(error: unknown): string {
  if (error instanceof BallchasingError) return error.message;
  return "Sync failed unexpectedly";
}

function outcomeMessage(name: string, outcome: SyncOutcome): string {
  const plural = (n: number) => `${n} new replay${n === 1 ? "" : "s"}`;
  switch (outcome.status) {
    case "ok":
      return outcome.newReplays > 0 ? `Synced ${plural(outcome.newReplays)} for ${name}.` : `${name} is up to date.`;
    case "partial":
      return `Synced ${plural(outcome.newReplays)} for ${name}. ${outcome.reason}`;
    case "error":
      return `Could not sync ${name}: ${outcome.reason}.`;
  }
}

export type SquadSyncResult = {
  mode: DataMode;
  startedAt: string;
  finishedAt: string;
  results: SyncResult[];
  totals: { players: number; newReplays: number; detailsFetched: number; partial: number; errors: number; cooldown: number };
};

/** Syncs every squad member in turn; one player's failure does not stop the rest. */
export async function syncSquad(deps: SyncDeps, options: Omit<SyncOptions, "detailLimit"> = {}): Promise<SquadSyncResult> {
  const startedAt = deps.now().toISOString();
  const squad = await deps.store.listSquad(deps.mode);
  const results: SyncResult[] = [];
  for (const player of squad) results.push(await syncPlayer(deps, player.key, options));
  const totals = { players: squad.length, newReplays: 0, detailsFetched: 0, partial: 0, errors: 0, cooldown: 0 };
  for (const r of results) {
    if (r.status === "cooldown") totals.cooldown++;
    if (r.status !== "synced") continue;
    if (r.outcome.status === "error") {
      totals.errors++;
      continue;
    }
    if (r.outcome.status === "partial") totals.partial++;
    totals.newReplays += r.outcome.newReplays;
    totals.detailsFetched += r.outcome.detailsFetched;
  }
  return { mode: deps.mode, startedAt, finishedAt: deps.now().toISOString(), results, totals };
}
