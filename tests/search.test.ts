import { describe, expect, it } from "vitest";
import { toPlayerKey } from "@/lib/domain";
import { parseReplayList } from "@/lib/server/ballchasing/parse";
import { DemoSource } from "@/lib/server/demo/source";
import type { ReplaySource } from "@/lib/server/source";
import { aggregateCandidates, searchPlayers } from "@/lib/server/search";
import { MemoryStore } from "@/lib/server/store/memory";
import { KAI, summary } from "./fixtures/ballchasing";

const kaiTeam = (name: string, rank?: { tier: number; division: number }) => ({
  name: "Blue",
  goals: 2,
  players: [{ name, id: KAI, score: 400, ...(rank ? { rank } : {}) }],
});

describe("aggregateCandidates", () => {
  const listings = parseReplayList([
    summary({ id: "old", rocket_league_id: "G1", date: "2026-12-01T20:00:00Z", blue: kaiTeam("Kai", { tier: 15, division: 1 }) }),
    summary({ id: "new", rocket_league_id: "G2", date: "2026-12-10T20:00:00Z", blue: kaiTeam("Kai the Great", { tier: 16, division: 2 }) }),
    // Same game uploaded twice.
    summary({ id: "new-dup", rocket_league_id: "G2", date: "2026-12-10T20:00:00Z", blue: kaiTeam("Kai the Great", { tier: 16, division: 2 }) }),
    summary({ id: "casual", rocket_league_id: "G3", playlist_id: "unranked-doubles", date: "2026-12-12T20:00:00Z", blue: kaiTeam("Kai the Great") }),
  ]);

  it("counts distinct games per player and keeps the newest name and ranked rank", () => {
    const [kai] = aggregateCandidates(listings, "kai");
    expect(kai.key).toBe(toPlayerKey("steam", KAI.id));
    expect(kai.name).toBe("Kai the Great");
    expect(kai.replayCount).toBe(3);
    expect(kai.lastSeenAt).toBe("2026-12-12T20:00:00.000Z");
    expect(kai.lastSeenRank).toEqual({ tier: 16, division: 2 });
    expect(kai.lastSeenPlaylist).toBe("ranked-doubles");
  });

  it("only returns players whose name contains the query, case-insensitively", () => {
    const names = aggregateCandidates(listings, "RIVAL").map((c) => c.name);
    expect(names.sort()).toEqual(["Rival One", "Rival Two"]);
  });

  it("filters by platform", () => {
    expect(aggregateCandidates(listings, "rival", "ps4").map((c) => c.key)).toEqual(["ps4:RivalOne"]);
  });

  it("sorts by replay count", () => {
    const counts = aggregateCandidates(listings, "").map((c) => c.replayCount);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
  });
});

describe("searchPlayers", () => {
  it("finds demo regulars, flags squad members, and caches the sample", async () => {
    const store = new MemoryStore();
    const demo = new DemoSource(() => Date.UTC(2026, 11, 15, 12));
    let listCalls = 0;
    const source: ReplaySource = {
      listReplays: (q) => {
        listCalls++;
        return demo.listReplays(q);
      },
      getReplay: (id) => demo.getReplay(id),
      detailBudget: 1000,
    };
    const deps = { mode: "demo" as const, store, source, now: () => new Date() };
    await store.addSquadPlayer("demo", {
      key: toPlayerKey("epic", "demo-0001-dynamo"),
      platform: "epic",
      platformId: "demo-0001-dynamo",
      name: "Demo Dynamo",
      addedAt: new Date().toISOString(),
    });

    const first = await searchPlayers(deps, { name: "demo" });
    expect(first.cached).toBe(false);
    const byName = new Map(first.candidates.map((c) => [c.name, c]));
    expect(byName.get("Demo Dynamo")?.inSquad).toBe(true);
    expect(byName.get("Demo Dolphin")?.inSquad).toBe(false);
    expect(byName.get("Demo Dolphin")?.replayCount).toBeGreaterThan(0);

    const second = await searchPlayers(deps, { name: "DEMO " });
    expect(second.cached).toBe(true);
    expect(listCalls).toBe(1);
  });
});
