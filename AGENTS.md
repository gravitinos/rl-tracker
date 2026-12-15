<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## rl-tracker

- Data comes only from the ballchasing.com API, server-side (`lib/server`). Never call it from the browser, never use tracker.gg or Psyonix APIs.
- `BALLCHASING_API_KEY` unset means demo mode: synthetic data, labeled as demo everywhere. Demo and live rows never mix (`mode` column).
- Poteto copy comes only from `lib/poteto.ts`. Do not add quotes that are not in that registry.
- Scheduled sync is the Kody job `@gravitinos/rl-tracker-sync` hitting `/api/cron/sync` with `CRON_SECRET`. Do not add a Vercel cron.
- Checks: `pnpm exec tsc --noEmit`, `pnpm lint`, `pnpm test`.

## Pull requests

PR screenshots and videos go up with gh's native attach flag (`gh pr create --attach`, `gh pr edit --attach`, `gh pr comment --attach`). Never commit media to the branch.
