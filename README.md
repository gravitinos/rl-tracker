# RL Squad

A Rocket League tracker for a squad of friends. Live at https://rl.tino.software.

Search a player by platform and name, add them to the shared squad, and the app pulls their replays from [ballchasing.com](https://ballchasing.com). You get rank per playlist, rank history, core and deep replay stats (boost, speed, positioning, demos), head-to-head comparisons and generated insights like tilt warnings and the squad's carry.

Stats cover replays uploaded to ballchasing.com (for example with BakkesMod's auto-upload), so "lifetime" means "across synced replays". ballchasing records ranks, not MMR, so rank charts plot tier and division.

## How it works

- `lib/domain.ts` is the contract every layer speaks: players, playlists, ranks, `PlayerMatch`.
- `lib/server/ballchasing` holds the API client (serialized queue, 429 backoff) and the zod parser. The key never leaves the server.
- `lib/server/sync.ts` does incremental syncs. It upserts list data first, then fetches full replay stats up to a budget, and writes a rank snapshot every run. Runs are idempotent.
- `lib/server/store` is Neon Postgres in production, or an in-memory store when `DATABASE_URL` is unset.
- `lib/analytics.ts` holds pure functions for summaries, trends, radar, comparisons and insights.
- `lib/server/service.ts` is the facade that pages and API routes call.

## Modes

Without `BALLCHASING_API_KEY` the app runs on a deterministic demo squad, labeled as demo on every page. Set the key and redeploy, and it switches to live data. Demo and live rows never mix.

## Environment

| Variable | Purpose |
| --- | --- |
| `BALLCHASING_API_KEY` | ballchasing.com API key. Unset means demo mode. |
| `DATABASE_URL` | Neon Postgres, set by the Vercel Neon integration. |
| `CRON_SECRET` | Bearer token for `/api/cron/sync`. |

Scheduled refresh runs every 6 hours. It is the Kody job `@gravitinos/rl-tracker-sync`, which calls `POST /api/cron/sync`. There is no Vercel cron.

## Develop

```bash
pnpm install
pnpm dev            # demo mode, in-memory store
pnpm test           # vitest
pnpm demo:check     # full demo sync, prints the squad overview
```
