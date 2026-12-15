import { MemoryStore } from "./memory";
import { NeonStore } from "./neon";
import type { Store } from "./types";

const globalStore = globalThis as typeof globalThis & { __rlTrackerStore?: Store };

/** Neon when DATABASE_URL is set, else an in-process store (kept across dev hot reloads). */
export function getStore(): Store {
  globalStore.__rlTrackerStore ??= process.env.DATABASE_URL
    ? new NeonStore(process.env.DATABASE_URL)
    : new MemoryStore();
  return globalStore.__rlTrackerStore;
}

export type { ReplayWrite, Store, StoredMatch, StoredReplay, SyncClaim } from "./types";
