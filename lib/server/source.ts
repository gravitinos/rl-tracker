import type { DataMode } from "@/lib/domain";
import { BallchasingClient, type ReplayListQuery } from "./ballchasing/client";
import { DemoSource } from "./demo/source";

/**
 * Where replays come from. Both implementations return raw ballchasing JSON,
 * so demo data goes through the same parser, store and analytics as live data.
 */
export interface ReplaySource {
  /** Raw replay summaries, newest game first. */
  listReplays(query: ReplayListQuery): Promise<unknown[]>;
  /** A raw replay with stats; throws BallchasingError("not-found") when unknown. */
  getReplay(id: string): Promise<unknown>;
  /** Replay details one player sync may fetch, to stay inside rate limits. */
  readonly detailBudget: number;
}

/** The one switch between demo and live data. */
export function getMode(): DataMode {
  return process.env.BALLCHASING_API_KEY ? "live" : "demo";
}

let live: ReplaySource | null = null;
let demo: ReplaySource | null = null;

export function getSource(mode: DataMode): ReplaySource {
  if (mode === "demo") return (demo ??= new DemoSource());
  const apiKey = process.env.BALLCHASING_API_KEY;
  if (!apiKey) throw new Error("BALLCHASING_API_KEY is not set");
  return (live ??= new BallchasingClient({ apiKey }));
}

export type { ReplayListQuery };
