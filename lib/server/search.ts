import { parsePlayerKey, type Platform, type PlayerCandidate, type PlayerKey } from "@/lib/domain";
import { parseReplayList, type ReplayListing } from "./ballchasing/parse";
import type { SyncDeps } from "./sync";

export const SEARCH_SAMPLE = 200;
const SEARCH_TTL_SECONDS = 600;
const MAX_CANDIDATES = 25;

export type SearchQuery = { name: string; platform?: Platform };
export type SearchResult = { candidates: PlayerCandidate[]; cached: boolean };

/** Distinct players seen in recent replays whose name contains the query. */
export async function searchPlayers(deps: SyncDeps, query: SearchQuery): Promise<SearchResult> {
  const name = query.name.trim();
  const cacheKey = `search:v1:${deps.mode}:${query.platform ?? "any"}:${name.toLowerCase()}`;
  let candidates = await deps.store.cacheGet<PlayerCandidate[]>(cacheKey);
  const cached = candidates !== null;
  if (!candidates) {
    const listings = parseReplayList(await deps.source.listReplays({ playerName: name, limit: SEARCH_SAMPLE }));
    candidates = aggregateCandidates(listings, name, query.platform);
    await deps.store.cachePut(cacheKey, candidates, SEARCH_TTL_SECONDS);
  }
  const squad = new Set((await deps.store.listSquad(deps.mode)).map((p) => p.key.toLowerCase()));
  return { candidates: candidates.map((c) => ({ ...c, inSquad: squad.has(c.key.toLowerCase()) })), cached };
}

export function aggregateCandidates(
  listings: readonly ReplayListing[],
  name: string,
  platform?: Platform,
): PlayerCandidate[] {
  const needle = name.trim().toLowerCase();
  const byKey = new Map<PlayerKey, PlayerCandidate>();
  const games = new Map<PlayerKey, Set<string>>();
  const newestFirst = [...listings].sort((a, b) => b.playedAt.localeCompare(a.playedAt));
  for (const listing of newestFirst) {
    for (const player of [...listing.teams.blue.players, ...listing.teams.orange.players]) {
      if (!player.name.toLowerCase().includes(needle)) continue;
      const parsed = parsePlayerKey(player.key)!;
      if (platform && parsed.platform !== platform) continue;
      let candidate = byKey.get(player.key);
      if (!candidate) {
        candidate = {
          key: player.key,
          platform: parsed.platform,
          platformId: parsed.id,
          name: player.name,
          lastSeenRank: null,
          lastSeenPlaylist: null,
          lastSeenAt: listing.playedAt,
          replayCount: 0,
          inSquad: false,
        };
        byKey.set(player.key, candidate);
      }
      const seen = games.get(player.key) ?? new Set<string>();
      seen.add(listing.matchKey);
      games.set(player.key, seen);
      candidate.replayCount = seen.size;
      if (!candidate.lastSeenRank && player.rank) {
        candidate.lastSeenRank = player.rank;
        candidate.lastSeenPlaylist = listing.playlist;
      }
    }
  }
  return [...byKey.values()]
    .sort((a, b) => b.replayCount - a.replayCount || b.lastSeenAt.localeCompare(a.lastSeenAt))
    .slice(0, MAX_CANDIDATES);
}
