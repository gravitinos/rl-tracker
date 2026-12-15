import { describe, expect, it } from "vitest";
import { toPlayerKey, type DataMode } from "@/lib/domain";
import { BallchasingError } from "@/lib/server/ballchasing/client";
import { DemoSource } from "@/lib/server/demo/source";
import type { ReplaySource } from "@/lib/server/source";
import { MemoryStore } from "@/lib/server/store/memory";
import { syncPlayer, syncSquad, type SyncDeps } from "@/lib/server/sync";

const DYNAMO = toPlayerKey("epic", "demo-0001-dynamo");
const KEEPER = toPlayerKey("steam", "demo-0002-keeper");
const LARRY = toPlayerKey("steam", "demo-0005-larry");
const START = Date.UTC(2026, 11, 15, 12, 0);
const mode: DataMode = "demo";

function setup(sourceFor?: (demo: DemoSource) => ReplaySource) {
  let clock = START;
  const demo = new DemoSource(() => clock);
  const store = new MemoryStore();
  const deps: SyncDeps = { mode, store, source: sourceFor ? sourceFor(demo) : demo, now: () => new Date(clock) };
  const advance = (ms: number) => {
    clock += ms;
  };
  const add = (key = DYNAMO, name = "Demo Dynamo") =>
    store.addSquadPlayer(mode, {
      key,
      platform: key.startsWith("epic") ? "epic" : "steam",
      platformId: key.split(":")[1],
      name,
      addedAt: new Date(START).toISOString(),
    });
  return { deps, store, advance, add };
}

describe("syncPlayer", () => {
  it("imports matches with full stats and a rank snapshot", async () => {
    const { deps, store, add } = setup();
    await add();
    const result = await syncPlayer(deps, DYNAMO);
    expect(result.status).toBe("synced");
    if (result.status !== "synced" || result.outcome.status === "error") throw new Error("expected success");
    expect(result.outcome.status).toBe("ok");
    expect(result.outcome.newReplays).toBeGreaterThan(20);
    const rows = await store.listMatches(mode, [DYNAMO]);
    expect(rows).toHaveLength(result.outcome.newReplays);
    expect(rows.every((r) => r.match.statsSource === "detail")).toBe(true);
    const snapshots = await store.listRankSnapshots(mode, [DYNAMO]);
    expect(snapshots).toHaveLength(1);
    expect(snapshots[0].ranks["ranked-doubles"]).toBeDefined();
  });

  it("converges: a second run changes nothing", async () => {
    const { deps, store, add, advance } = setup();
    await add();
    await syncPlayer(deps, DYNAMO);
    const before = await store.listMatches(mode, [DYNAMO]);
    advance(1000);
    const again = await syncPlayer(deps, DYNAMO, { force: true });
    if (again.status !== "synced" || again.outcome.status === "error") throw new Error("expected success");
    expect(again.outcome.newReplays).toBe(0);
    expect(again.outcome.detailsFetched).toBe(0);
    expect(await store.listMatches(mode, [DYNAMO])).toEqual(before);
  });

  it("collapses duplicate uploads of the same game into one match", async () => {
    const { deps, store, add } = setup();
    await add();
    await syncPlayer(deps, DYNAMO);
    const rows = await store.listMatches(mode, [DYNAMO]);
    const games = new Set(rows.map((r) => `${r.match.playedAt}|${r.match.playlist}`));
    expect(games.size).toBe(rows.length);
  });

  it("fetches only games played since the last sync", async () => {
    const { deps, store, add, advance } = setup();
    await add(LARRY, "Lone Wolf Larry");
    await syncPlayer(deps, LARRY);
    const before = (await store.listMatches(mode, [LARRY])).length;
    advance(5 * 86_400_000);
    const next = await syncPlayer(deps, LARRY);
    if (next.status !== "synced" || next.outcome.status === "error") throw new Error("expected success");
    const after = (await store.listMatches(mode, [LARRY])).length;
    expect(next.outcome.newReplays).toBeGreaterThan(0);
    expect(after - before).toBe(next.outcome.newReplays);
    expect(next.outcome.detailsFetched).toBe(next.outcome.newReplays);
  });

  it("refuses a second sync inside the cooldown unless forced", async () => {
    const { deps, add, advance } = setup();
    await add();
    await syncPlayer(deps, DYNAMO);
    advance(30_000);
    const blocked = await syncPlayer(deps, DYNAMO);
    expect(blocked.status).toBe("cooldown");
    if (blocked.status === "cooldown") expect(blocked.retryInSeconds).toBe(60);
    expect((await syncPlayer(deps, DYNAMO, { force: true })).status).toBe("synced");
  });

  it("reports a partial sync at the detail budget and fills in on the next run", async () => {
    const { deps, store, add, advance } = setup((demo) => ({
      listReplays: (q) => demo.listReplays(q),
      getReplay: (id) => demo.getReplay(id),
      detailBudget: 5,
    }));
    await add();
    const first = await syncPlayer(deps, DYNAMO);
    if (first.status !== "synced") throw new Error("expected synced");
    expect(first.outcome.status).toBe("partial");
    if (first.outcome.status === "partial") {
      expect(first.outcome.detailsFetched).toBe(5);
      expect(first.outcome.reason).toMatch(/limit of 5/);
    }
    const rows = await store.listMatches(mode, [DYNAMO]);
    // Newest first get their details.
    expect(rows.slice(0, 5).every((r) => r.match.statsSource === "detail")).toBe(true);
    expect(rows.filter((r) => r.match.statsSource === "detail")).toHaveLength(5);

    advance(120_000);
    await syncPlayer(deps, DYNAMO);
    expect((await store.listMatches(mode, [DYNAMO])).filter((r) => r.match.statsSource === "detail")).toHaveLength(10);
  });

  it("keeps list data and reports partial when rate limited", async () => {
    const { deps, store, add } = setup((demo) => ({
      listReplays: (q) => demo.listReplays(q),
      getReplay: async () => {
        throw new BallchasingError("rate-limited", "slow down", 429, 1800);
      },
      detailBudget: 40,
    }));
    await add();
    const result = await syncPlayer(deps, DYNAMO);
    if (result.status !== "synced") throw new Error("expected synced");
    expect(result.outcome.status).toBe("partial");
    if (result.outcome.status === "partial") expect(result.outcome.reason).toMatch(/rate limit/);
    const rows = await store.listMatches(mode, [DYNAMO]);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.match.statsSource === "list")).toBe(true);
  });

  it("records an error outcome when the list call fails", async () => {
    const { deps, store, add } = setup(() => ({
      listReplays: async () => {
        throw new BallchasingError("unauthorized", "ballchasing.com rejected the API key.", 401);
      },
      getReplay: async () => ({}),
      detailBudget: 40,
    }));
    await add();
    const result = await syncPlayer(deps, DYNAMO);
    if (result.status !== "synced") throw new Error("expected synced");
    expect(result.outcome).toMatchObject({ status: "error", reason: "ballchasing.com rejected the API key." });
    expect((await store.getSquadPlayer(mode, DYNAMO))?.lastSync?.status).toBe("error");
  });

  it("reuses a detail another squad member already fetched", async () => {
    const { deps, store, add } = setup();
    await add(DYNAMO, "Demo Dynamo");
    await add(KEEPER, "Captain Keeper");
    const squad = await syncSquad(deps);
    expect(squad.totals.players).toBe(2);
    const [dynamo, keeper] = squad.results;
    if (dynamo.status !== "synced" || keeper.status !== "synced") throw new Error("expected synced");
    if (keeper.outcome.status === "error") throw new Error("expected success");
    const keeperRows = await store.listMatches(mode, [KEEPER]);
    const shared = keeperRows.filter((r) => r.match.teammates.includes(DYNAMO) || r.match.opponents.includes(DYNAMO));
    expect(shared.length).toBeGreaterThan(0);
    expect(keeper.outcome.detailsFetched).toBeLessThan(keeperRows.length);
  });

  it("does nothing for a player outside the squad", async () => {
    const { deps } = setup();
    expect((await syncPlayer(deps, DYNAMO)).status).toBe("not-in-squad");
  });
});
