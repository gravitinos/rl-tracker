import { BallchasingError, type ReplayListQuery } from "../ballchasing/client";
import type { ReplaySource } from "../source";
import { detailJson, findGame, gamesUntil, summaryJson, type DemoGame } from "./universe";

/** Serves the fictional demo scene in ballchasing's JSON shapes. */
export class DemoSource implements ReplaySource {
  /** No rate limits to respect, so a sync fetches every missing detail. */
  readonly detailBudget = 1000;

  constructor(private readonly now: () => number = Date.now) {}

  async listReplays(query: ReplayListQuery): Promise<unknown[]> {
    const after = query.playedAfter ? Date.parse(query.playedAfter) : -Infinity;
    const wantedId = query.playerId?.toLowerCase();
    const wantedName = query.playerName?.toLowerCase();
    const has = (g: DemoGame, test: (p: DemoGame["teams"]["blue"]["players"][number]["person"]) => boolean) =>
      [...g.teams.blue.players, ...g.teams.orange.players].some((l) => test(l.person));
    return gamesUntil(this.now())
      .filter((g) => g.playedAt >= after)
      .filter((g) => !wantedId || has(g, (p) => `${p.platform}:${p.id}`.toLowerCase() === wantedId))
      .filter((g) => !wantedName || has(g, (p) => p.name.toLowerCase().includes(wantedName)))
      .slice(0, query.limit)
      .map(summaryJson);
  }

  async getReplay(id: string): Promise<unknown> {
    const game = findGame(id, this.now());
    if (!game) throw new BallchasingError("not-found", "Not found on ballchasing.com.", 404);
    return detailJson(game);
  }
}
