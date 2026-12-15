import { describe, expect, it } from "vitest";
import {
  carryIndex,
  compare,
  coverage,
  currentStreak,
  insightsForPlayer,
  insightsForSquad,
  radarAxes,
  rankHistory,
  rollingForm,
  scoreDistribution,
  sessions,
  summarizePlayer,
  summarizePlaylists,
} from "@/lib/analytics";
import type { PlayerMatch, Rank } from "@/lib/domain";
import { FOE, MATE, ME, at, deep, makeMatch } from "./helpers/matches";

const rank = (tier: number, division: number): Rank => ({ tier, division }) as Rank;

describe("summarizePlayer", () => {
  it("computes record, rates, and per-game counters over detailed games only", () => {
    const matches = [
      makeMatch({ result: "win", core: { score: 500, goals: 2, assists: 0, saves: 1, shots: 4, mvp: true } }),
      makeMatch({ result: "loss", core: { score: 300, goals: 1, assists: 1, saves: 3, shots: 4, mvp: false } }),
      makeMatch({ result: "win", core: { score: 400, goals: 0, assists: 0, saves: 0, shots: 0, mvp: false }, statsSource: "list" }),
      makeMatch({ result: "loss", core: { score: 200, goals: 0, assists: 0, saves: 0, shots: 0, mvp: false }, statsSource: "list" }),
    ];
    const s = summarizePlayer(matches);
    expect(s.games).toBe(4);
    expect(s.wins).toBe(2);
    expect(s.winRate).toBe(0.5);
    expect(s.mvpRate).toBe(0.25);
    expect(s.avgScore).toBe(350);
    expect(s.detailedGames).toBe(2);
    expect(s.perGame.goals).toBe(1.5);
    expect(s.perGame.saves).toBe(2);
    expect(s.shootingRate).toBe(3 / 8);
    expect(s.deep).toBeNull();
  });

  it("returns nulls for an empty or list-only history", () => {
    expect(summarizePlayer([]).winRate).toBeNull();
    const listOnly = summarizePlayer([makeMatch({ statsSource: "list" })]);
    expect(listOnly.perGame.goals).toBeNull();
    expect(listOnly.shootingRate).toBeNull();
  });

  it("averages deep stats and counts the games that had them", () => {
    const s = summarizePlayer([makeMatch({ deep: deep({ bpm: 300 }) }), makeMatch({ deep: deep({ bpm: 500 }) }), makeMatch()]);
    expect(s.deep?.games).toBe(2);
    expect(s.deep?.bpm).toBe(400);
  });
});

describe("carryIndex", () => {
  it("is score over team score times team size, 1v1 excluded", () => {
    const c = carryIndex([
      makeMatch({ core: { score: 600, goals: 0, assists: 0, saves: 0, shots: 0, mvp: true }, teamScore: 900, teamSize: 2 }),
      makeMatch({ core: { score: 300, goals: 0, assists: 0, saves: 0, shots: 0, mvp: false }, teamScore: 900, teamSize: 3 }),
      makeMatch({ playlist: "ranked-duels", teamSize: 1, teamScore: 400 }),
    ]);
    expect(c.games).toBe(2);
    expect(c.value).toBeCloseTo((600 / 900) * 2 * 0.5 + (300 / 900) * 3 * 0.5);
  });
});

describe("sessions and streaks", () => {
  it("splits sessions at gaps longer than 45 minutes", () => {
    const s = sessions([
      makeMatch({ playedAt: at(0) }),
      makeMatch({ playedAt: at(40) }),
      makeMatch({ playedAt: at(85), result: "loss" }),
      makeMatch({ playedAt: at(131) }),
    ]);
    expect(s.map((x) => x.games)).toEqual([3, 1]);
    expect(s[0].wins).toBe(2);
    expect(s[0].losses).toBe(1);
  });

  it("finds the current streak regardless of input order", () => {
    const streak = currentStreak([
      makeMatch({ playedAt: at(30), result: "win" }),
      makeMatch({ playedAt: at(10), result: "loss" }),
      makeMatch({ playedAt: at(20), result: "win" }),
    ]);
    expect(streak).toEqual({ result: "win", count: 2 });
  });
});

describe("tilt insight", () => {
  const session = (start: number, results: string[]) =>
    results.map((r, i) => makeMatch({ playedAt: at(start + i * 8), result: r === "W" ? "win" : "loss" }));

  it("fires when the latest session ends on three or more losses", () => {
    const matches = [...session(0, ["W", "W"]), ...session(600, ["W", "L", "L", "L"])];
    const tilt = insightsForPlayer({ key: ME, name: "Me", matches }).find((i) => i.kind === "tilt");
    expect(tilt?.metric).toBe("3L");
    expect(tilt?.tone).toBe("bad");
    expect(tilt?.phrase).toBe("believeInUBigDawg");
  });

  it("ignores a loss streak in an earlier session", () => {
    const matches = [...session(0, ["L", "L", "L", "L"]), ...session(600, ["W", "L"])];
    expect(insightsForPlayer({ key: ME, name: "Me", matches }).some((i) => i.kind === "tilt")).toBe(false);
  });
});

describe("playlists and rank history", () => {
  it("orders playlists by registry and tracks current and peak rank", () => {
    const matches = [
      makeMatch({ playlist: "ranked-standard", playedAt: at(0), rank: rank(14, 1) }),
      makeMatch({ playlist: "ranked-doubles", playedAt: at(10), rank: rank(15, 2) }),
      makeMatch({ playlist: "ranked-doubles", playedAt: at(20), rank: rank(16, 1) }),
      makeMatch({ playlist: "ranked-doubles", playedAt: at(30), rank: rank(15, 4), result: "loss" }),
    ];
    const [doubles, standard] = summarizePlaylists(matches);
    expect(doubles.playlist).toBe("ranked-doubles");
    expect(standard.playlist).toBe("ranked-standard");
    expect(doubles.currentRank).toEqual(rank(15, 4));
    expect(doubles.peakRank).toEqual(rank(16, 1));
    expect(doubles.streak).toEqual({ result: "loss", count: 1 });
  });

  it("merges snapshots and collapses repeated ranks to steps", () => {
    const matches = [10, 20, 30, 40].map((m) => makeMatch({ playedAt: at(m), rank: rank(15, 1) }));
    const snapshots = [{ playerKey: ME, takenAt: at(50), ranks: { "ranked-doubles": rank(15, 2) }, matchCount: 4 }];
    const [series] = rankHistory(matches, snapshots);
    expect(series.points.map((p) => [p.playedAt, p.rankScore, p.source])).toEqual([
      [at(10), 60, "match"],
      [at(40), 60, "match"],
      [at(50), 61, "snapshot"],
    ]);
  });
});

describe("trends", () => {
  it("rolls win rate over the window", () => {
    const form = rollingForm(
      ["win", "loss", "loss", "win"].map((r, i) => makeMatch({ playedAt: at(i * 10), result: r as "win" | "loss" })),
      2,
    );
    expect(form.map((p) => p.winRate)).toEqual([1, 0.5, 0, 0.5]);
  });

  it("buckets scores including empty buckets", () => {
    const core = (score: number) => ({ score, goals: 0, assists: 0, saves: 0, shots: 0, mvp: false });
    const buckets = scoreDistribution([makeMatch({ core: core(50) }), makeMatch({ core: core(250) }), makeMatch({ core: core(299) })]);
    expect(buckets.map((b) => b.count)).toEqual([1, 0, 2]);
    expect(buckets[2].label).toBe("200–299");
  });

  it("reports coverage honestly", () => {
    const c = coverage([makeMatch({ playedAt: at(0) }), makeMatch({ playedAt: at(10), statsSource: "list" })]);
    expect(c.games).toBe(2);
    expect(c.detailedGames).toBe(1);
    expect(c.label).toMatch(/^2 synced replays, /);
  });
});

describe("radarAxes", () => {
  it("scales each axis to the squad's best", () => {
    const radar = radarAxes([
      { key: ME, name: "Me", matches: [makeMatch({ deep: deep({ bpm: 400, avgSpeed: 1600 }) })] },
      { key: MATE, name: "Mate", matches: [makeMatch({ playerKey: MATE, deep: deep({ bpm: 200, avgSpeed: 1600 }) })] },
      { key: FOE, name: "List only", matches: [makeMatch({ playerKey: FOE, statsSource: "list" })] },
    ]);
    const [me, mate, listOnly] = radar.players;
    expect(me.values.boost).toBe(100);
    expect(mate.values.boost).toBe(50);
    expect(listOnly.values.boost).toBeNull();
    expect(radar.axes.map((a) => a.id)).toEqual(["offense", "defense", "playmaking", "boost", "speed", "aggression"]);
  });
});

describe("compare", () => {
  it("counts games together and against, merging both players' rows", () => {
    const together = makeMatch({ playedAt: at(0), teammates: [MATE], result: "win" });
    const togetherMate = { ...together, playerKey: MATE, teammates: [ME], replayId: "dup-upload" };
    const against1 = makeMatch({ playedAt: at(10), teammates: [], opponents: [MATE], result: "win" });
    const against2 = makeMatch({ playerKey: MATE, playedAt: at(20), teammates: [], opponents: [ME], result: "win" });
    const unrelated = makeMatch({ playedAt: at(30), teammates: [FOE], opponents: [] });
    const result = compare(
      { key: ME, name: "Me", matches: [together, against1, unrelated] },
      { key: MATE, name: "Mate", matches: [togetherMate, against2] },
    );
    expect(result.headToHead.together).toEqual({ games: 1, wins: 1, losses: 0, winRate: 1 });
    expect(result.headToHead.against).toEqual({ games: 2, aWins: 1, bWins: 1 });
  });

  it("marks the better side, respecting lower-is-better stats", () => {
    const core = (saves: number) => ({ score: 300, goals: 0, assists: 0, saves, shots: 1, mvp: false });
    const result = compare(
      { key: ME, name: "Me", matches: [makeMatch({ core: core(3), deep: { ...deep(), demo: { inflicted: 1, taken: 3 } } })] },
      { key: MATE, name: "Mate", matches: [makeMatch({ core: core(1), deep: { ...deep(), demo: { inflicted: 1, taken: 1 } } })] },
    );
    const row = (id: string) => result.rows.find((r) => r.id === id)!;
    expect(row("saves").better).toBe("a");
    expect(row("demosTaken").better).toBe("b");
    expect(row("demos").better).toBe("tie");
  });
});

describe("insights", () => {
  function climber(): PlayerMatch[] {
    return Array.from({ length: 12 }, (_, i) =>
      makeMatch({ playedAt: at(i * 600), rank: rank(13 + Math.floor(i / 4), 1), result: i % 3 === 0 ? "loss" : "win" }),
    );
  }

  it("spots a rank climb and says it is across synced replays", () => {
    const insights = insightsForPlayer({ key: ME, name: "Me", matches: climber() });
    const up = insights.find((i) => i.kind === "trend-up");
    expect(up?.metric).toBe("+8 div");
    expect(up?.phrase).toBe("delusionalGoalsWork");
    for (const i of insights) {
      expect(i.body).toContain("across synced replays");
      expect(i.body).not.toMatch(/lifetime/i);
    }
  });

  it("reports the ranked playlist that moved most, and only a winning best playlist", () => {
    const steady = Array.from({ length: 12 }, (_, i) =>
      makeMatch({ playlist: "ranked-duels", playedAt: at(i * 600), rank: rank(15, 1), result: i % 2 ? "win" : "loss" }),
    );
    const mover = Array.from({ length: 10 }, (_, i) =>
      makeMatch({ playlist: "ranked-standard", playedAt: at(9000 + i * 600), rank: rank(10 + Math.floor(i / 3), 1), result: i % 2 ? "loss" : "win" }),
    );
    const insights = insightsForPlayer({ key: ME, name: "Me", matches: [...steady, ...mover] });
    expect(insights.find((i) => i.kind === "trend-up")?.title).toBe("Climbing in 3s");
    expect(insights.some((i) => i.kind === "best-playlist")).toBe(false);
  });

  it("names the squad saves and carry leaders", () => {
    const core = (score: number, saves: number) => ({ score, goals: 0, assists: 0, saves, shots: 0, mvp: false });
    const games = (key: typeof ME, score: number, saves: number) =>
      Array.from({ length: 10 }, (_, i) => makeMatch({ playerKey: key, playedAt: at(i * 600), core: core(score, saves), teamScore: 800 }));
    const insights = insightsForSquad([
      { key: ME, name: "Me", matches: games(ME, 500, 1) },
      { key: MATE, name: "Mate", matches: games(MATE, 300, 3) },
    ]);
    const saves = insights.find((i) => i.kind === "saves-leader");
    expect(saves?.playerKey).toBe(MATE);
    expect(saves?.id).toBe("saves-leader:squad");
    const carry = insights.find((i) => i.kind === "carry");
    expect(carry?.playerKey).toBe(ME);
    expect(carry?.metric).toBe("1.25×");
  });
});
