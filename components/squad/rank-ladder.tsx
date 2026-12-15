import Link from "next/link";
import { RANK_TIERS, rankName, rankScore, type PlaylistId, type Rank } from "@/lib/domain";
import { RANK_FAMILY_STYLE, ROUTES, initials } from "@/lib/ui";

export type LadderRow = {
  playlist: PlaylistId;
  label: string;
  members: { key: string; name: string; color: string; rank: Rank }[];
};

/** Where each member sits on the rank ladder, per ranked playlist. */
export function RankLadder({ rows }: { rows: LadderRow[] }) {
  const scores = rows.flatMap((r) => r.members.map((m) => rankScore(m.rank)));
  if (scores.length === 0) return <p className="text-sm text-muted-foreground">No ranked games synced yet.</p>;
  const minTier = Math.max(1, Math.floor(Math.min(...scores) / 4) - 1);
  const maxTier = Math.min(22, Math.floor(Math.max(...scores) / 4) + 1);
  const lo = minTier * 4;
  const hi = (maxTier + 1) * 4;
  const x = (score: number) => ((score + 0.5 - lo) / (hi - lo)) * 100;

  const families: { family: (typeof RANK_TIERS)[number]["family"]; from: number; to: number }[] = [];
  for (let tier = minTier; tier <= maxTier; tier++) {
    const family = RANK_TIERS[tier].family;
    const last = families.at(-1);
    if (last?.family === family) last.to = (tier + 1) * 4;
    else families.push({ family, from: tier * 4, to: (tier + 1) * 4 });
  }

  return (
    <div className="flex flex-col gap-5">
      {rows.map((row) => {
        const placed = packLanes(row.members.map((m) => ({ ...m, x: x(rankScore(m.rank)) })));
        const lanes = Math.max(0, ...placed.map((m) => m.lane));
        return (
          <div key={row.playlist} className="grid grid-cols-[3.5rem_1fr] items-center gap-3">
            <div className="font-display text-sm font-semibold text-muted-foreground">{row.label}</div>
            <div className="relative" style={{ height: 48 + lanes * 22 }}>
              <div className="absolute inset-x-0 bottom-[2px] flex h-1.5 gap-[2px] overflow-hidden rounded-full">
                {families.map((f) => (
                  <div
                    key={f.family}
                    style={{
                      width: `${((f.to - f.from) / (hi - lo)) * 100}%`,
                      background: `linear-gradient(90deg, ${RANK_FAMILY_STYLE[f.family].from}, ${RANK_FAMILY_STYLE[f.family].to})`,
                      opacity: 0.55,
                    }}
                  />
                ))}
              </div>
              {placed.map((m) => (
                <Link
                  key={m.key}
                  href={ROUTES.player(m.key)}
                  title={`${m.name}: ${rankName(m.rank)}`}
                  className="group absolute bottom-0 flex -translate-x-1/2 flex-col items-center"
                  style={{ left: `${m.x}%`, zIndex: 3 - m.lane }}
                >
                  <span
                    className="flex size-7 items-center justify-center rounded-lg font-display text-[10px] font-bold text-white ring-2 ring-background transition-transform group-hover:-translate-y-0.5"
                    style={{ background: m.color }}
                  >
                    {initials(m.name)}
                  </span>
                  <span className="w-0.5 opacity-70" style={{ background: m.color, height: 6 + m.lane * 22 }} />
                  <span className="size-2.5 rounded-full ring-2 ring-background" style={{ background: m.color }} />
                </Link>
              ))}
            </div>
          </div>
        );
      })}
      <div className="grid grid-cols-[3.5rem_1fr] gap-3">
        <span />
        <div className="relative flex text-[10px] text-faint">
          {families.map((f) => (
            <span key={f.family} className="truncate" style={{ width: `${((f.to - f.from) / (hi - lo)) * 100}%` }}>
              {RANK_FAMILY_STYLE[f.family].label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Greedy lanes: each marker takes the lowest lane whose last marker is far enough left (a marker is ~11% of a phone-width track). */
function packLanes<T extends { x: number }>(markers: T[], gap = 11, maxLanes = 3): (T & { lane: number })[] {
  const lastX: number[] = [];
  return [...markers]
    .sort((a, b) => a.x - b.x)
    .map((m) => {
      let lane = lastX.findIndex((x) => m.x - x >= gap);
      if (lane === -1) lane = lastX.length < maxLanes ? lastX.length : lastX.indexOf(Math.min(...lastX));
      lastX[lane] = m.x;
      return { ...m, lane };
    });
}
