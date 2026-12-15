/**
 * Runs the real service against demo data in the in-memory store: seeds the
 * demo squad (a full sync through parser, store and analytics), then prints
 * what the squad page would show.
 */
process.env.DATABASE_URL = "";
process.env.BALLCHASING_API_KEY = "";

async function main() {
  const service = await import("../lib/server/service");
  const started = Date.now();
  const overview = await service.getSquadOverview();
  const seededMs = Date.now() - started;

  console.log(`mode=${overview.mode} db=${overview.db} seeded+synced in ${seededMs}ms`);
  console.log(`squad coverage: ${overview.coverage.label}`);
  console.table(
    overview.squad.map((c) => ({
      name: c.player.name,
      games: c.summary.games,
      detailed: c.summary.detailedGames,
      winRate: pct(c.summary.winRate),
      goalsPg: fixed(c.summary.perGame.goals),
      savesPg: fixed(c.summary.perGame.saves),
      demosPg: fixed(c.summary.deep?.demosInflictedPerGame ?? null),
      carry: fixed(c.carry.value),
      rank: c.headlineRank ? `${c.headlineRank.short} ${c.headlineRank.label}` : "-",
      form: c.form.map((r) => (r === "win" ? "W" : "L")).join(""),
      lastSync: c.player.lastSync?.status ?? "-",
    })),
  );
  console.log("insights:");
  for (const i of overview.insights) {
    console.log(`  [${i.tone}] ${i.title} (${i.metric ?? ""})${i.phrase ? ` «${i.phrase}»` : ""}: ${i.body}`);
  }
  console.log("radar:");
  for (const p of overview.radar.players) console.log(`  ${p.name.padEnd(18)} ${JSON.stringify(p.values)}`);

  const first = overview.squad[0].player;
  const player = await service.getPlayerOverview(first.key);
  console.log(
    `player ${first.name}: ${player?.rankHistory.map((s) => `${s.short}:${s.points.length}pts`).join(" ")}, ` +
      `${player?.sessions.length} sessions, ${player?.recentMatches.length} recent rows`,
  );
  for (const other of overview.squad.slice(1).map((c) => c.player)) {
    const h2h = (await service.getComparison(first.key, other.key))?.comparison.headToHead;
    console.log(
      `compare ${first.name} vs ${other.name}: together ${h2h?.together.wins}-${h2h?.together.losses}, ` +
        `against ${h2h?.against.aWins}-${h2h?.against.bWins}`,
    );
  }
  const match = await service.getMatch(overview.recentGames[0].replayId);
  console.log(`latest game ${match?.match.replayId} on ${match?.match.mapName}, externalUrl=${match?.externalUrl}`);
  const search = await service.searchPlayers({ name: "demo" });
  console.log(`search "demo": ${search.candidates.map((c) => `${c.name}(${c.replayCount}${c.inSquad ? ",squad" : ""})`).join(", ")}`);
  const resync = await service.syncPlayer(first.key);
  console.log(`sync again right away: ${resync.status} - ${resync.message}`);
}

const pct = (v: number | null) => (v === null ? "-" : `${Math.round(v * 100)}%`);
const fixed = (v: number | null) => (v === null ? "-" : v.toFixed(2));

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
