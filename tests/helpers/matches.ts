import { toPlayerKey, type DeepStats, type PlayerKey, type PlayerMatch } from "@/lib/domain";

export const ME = toPlayerKey("steam", "me");
export const MATE = toPlayerKey("epic", "mate");
export const FOE = toPlayerKey("ps4", "foe");

let counter = 0;

/** A detailed 2v2 ranked-doubles win unless overridden. */
export function makeMatch(overrides: Partial<PlayerMatch> = {}): PlayerMatch {
  counter++;
  return {
    replayId: `r${counter}`,
    playerKey: ME,
    playedAt: new Date(Date.UTC(2026, 11, 1, 0, counter * 10)).toISOString(),
    playlist: "ranked-doubles",
    season: "f21",
    durationSeconds: 300,
    overtime: false,
    team: "blue",
    result: "win",
    teamGoals: 3,
    opponentGoals: 1,
    teamScore: 800,
    teamSize: 2,
    rank: null,
    statsSource: "detail",
    core: { score: 400, goals: 1, assists: 1, saves: 1, shots: 2, mvp: false },
    deep: null,
    teammates: [MATE],
    opponents: [FOE, toPlayerKey("xbox", "foe2")],
    ...overrides,
  };
}

/** Games at fixed minute offsets from a base time. */
export function at(minutes: number, base = Date.UTC(2026, 11, 1, 0, 0)): string {
  return new Date(base + minutes * 60_000).toISOString();
}

export function deep(overrides: { bpm?: number; avgSpeed?: number; demos?: number; defensive?: number } = {}): DeepStats {
  return {
    boost: {
      bpm: overrides.bpm ?? 400,
      avgAmount: 45,
      amountCollected: 2500,
      amountStolen: 500,
      percentZeroBoost: 10,
      percentFullBoost: 10,
      amountOverfill: 600,
    },
    movement: {
      avgSpeed: overrides.avgSpeed ?? 1500,
      totalDistance: 500000,
      percentSupersonic: 15,
      percentGround: 60,
      percentLowAir: 37,
      percentHighAir: 3,
      powerslideCount: 80,
    },
    positioning: {
      avgDistanceToBall: 2800,
      percentDefensiveThird: overrides.defensive ?? 45,
      percentNeutralThird: 30,
      percentOffensiveThird: 25,
      percentBehindBall: 75,
      percentMostBack: 50,
      percentMostForward: 50,
      percentClosestToBall: 50,
    },
    demo: { inflicted: overrides.demos ?? 1, taken: 1 },
  };
}

