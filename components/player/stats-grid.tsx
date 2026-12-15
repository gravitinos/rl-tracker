import { StatTile } from "@/components/stat-tile";
import { ThirdsBar } from "@/components/thirds-bar";
import { formatStat, type CarryIndex, type PlayerSummary } from "@/lib/analytics";

/** Headline stats; per-game counters only count games with full stats. */
export function StatsGrid({ summary, carry }: { summary: PlayerSummary; carry?: CarryIndex }) {
  const detailedNote = `per game · ${summary.detailedGames} with full stats`;
  const tiles = [
    { label: "Win rate", value: formatStat(summary.winRate, "rate"), sub: `${summary.wins}–${summary.losses} record`, accent: true },
    { label: "Games", value: String(summary.games), sub: "synced replays" },
    { label: "MVP rate", value: formatStat(summary.mvpRate, "rate"), sub: "of games played" },
    { label: "Score / game", value: formatStat(summary.avgScore, "integer"), sub: "in-game score" },
    ...(carry
      ? [{ label: "Carry index", value: formatStat(carry.value, "multiplier"), sub: `team score share · ${carry.games} games` }]
      : []),
    { label: "Goals", value: formatStat(summary.perGame.goals, "decimal"), sub: detailedNote },
    { label: "Assists", value: formatStat(summary.perGame.assists, "decimal"), sub: detailedNote },
    { label: "Saves", value: formatStat(summary.perGame.saves, "decimal"), sub: detailedNote },
    { label: "Shots", value: formatStat(summary.perGame.shots, "decimal"), sub: detailedNote },
    { label: "Shooting", value: formatStat(summary.shootingRate, "rate"), sub: "goals per shot" },
  ];
  return (
    <div className={tiles.length === 10 ? "grid grid-cols-2 gap-3 md:grid-cols-5" : "grid grid-cols-2 gap-3 md:grid-cols-3"}>
      {tiles.map((t) => (
        <StatTile key={t.label} label={t.label} value={t.value} sub={t.sub} accent={t.accent} />
      ))}
    </div>
  );
}

export function DeepStats({ summary }: { summary: PlayerSummary }) {
  const deep = summary.deep;
  if (!deep) {
    return (
      <p className="text-sm text-muted-foreground">
        Boost, speed and positioning appear once replays with full stats are synced.
      </p>
    );
  }
  const items = [
    { label: "Boost used / min", value: formatStat(deep.bpm, "integer") },
    { label: "Avg boost held", value: formatStat(deep.avgBoost, "integer") },
    { label: "Time on zero boost", value: formatStat(deep.zeroBoostPct, "percent") },
    { label: "Avg speed", value: formatStat(deep.avgSpeed, "speed") },
    { label: "Supersonic", value: formatStat(deep.supersonicPct, "percent") },
    { label: "Behind the ball", value: formatStat(deep.behindBallPct, "percent") },
    { label: "Demos / game", value: formatStat(deep.demosInflictedPerGame, "decimal") },
    { label: "Demoed / game", value: formatStat(deep.demosTakenPerGame, "decimal") },
  ];
  return (
    <div className="flex flex-col gap-5">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4">
        {items.map((item) => (
          <div key={item.label} className="min-w-0">
            <dt className="truncate text-xs text-muted-foreground">{item.label}</dt>
            <dd className="mt-0.5 font-display text-xl font-semibold tabular-nums">{item.value}</dd>
          </div>
        ))}
      </dl>
      <div>
        <div className="mb-2 text-xs text-muted-foreground">Where they spend the game</div>
        <ThirdsBar defensive={deep.defensiveThirdPct} neutral={deep.neutralThirdPct} offensive={deep.offensiveThirdPct} />
      </div>
    </div>
  );
}
