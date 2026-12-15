import { cn } from "@/lib/utils";

export type MirrorRow = {
  id: string;
  label: string;
  left: number | null;
  right: number | null;
  leftText: string;
  rightText: string;
  /** The side that wins this stat; lit, the other dimmed. */
  better: "left" | "right" | "tie" | null;
};

/** Two-sided bars from a center spine, scaled per row to the larger side. */
export function MirrorBars({
  rows,
  leftColor,
  rightColor,
  className,
}: {
  rows: MirrorRow[];
  leftColor: string;
  rightColor: string;
  className?: string;
}) {
  return (
    <ul className={cn("flex flex-col gap-3", className)}>
      {rows.map((row) => {
        const max = Math.max(row.left ?? 0, row.right ?? 0);
        const pct = (v: number | null) => (!v || max === 0 ? 0 : Math.max(2, (v / max) * 100));
        const dimLeft = row.better === "right";
        const dimRight = row.better === "left";
        return (
          <li key={row.id}>
            <div className="mb-1 grid grid-cols-[1fr_auto_1fr] items-baseline gap-2 text-sm">
              <span className={cn("font-display font-semibold tabular-nums", dimLeft ? "text-muted-foreground" : "text-foreground")}>
                {row.leftText}
              </span>
              <span className="text-center text-xs text-muted-foreground">{row.label}</span>
              <span
                className={cn(
                  "text-right font-display font-semibold tabular-nums",
                  dimRight ? "text-muted-foreground" : "text-foreground",
                )}
              >
                {row.rightText}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-[2px]" aria-hidden>
              <div className="flex h-2 justify-end overflow-hidden rounded-l-[4px] bg-white/4">
                <div
                  className="h-full rounded-l-[4px] transition-[width] duration-700"
                  style={{
                    width: `${pct(row.left)}%`,
                    background: leftColor,
                    opacity: dimLeft ? 0.35 : 1,
                    boxShadow: row.better === "left" ? `0 0 12px ${leftColor}88` : undefined,
                  }}
                />
              </div>
              <div className="flex h-2 overflow-hidden rounded-r-[4px] bg-white/4">
                <div
                  className="h-full rounded-r-[4px] transition-[width] duration-700"
                  style={{
                    width: `${pct(row.right)}%`,
                    background: rightColor,
                    opacity: dimRight ? 0.35 : 1,
                    boxShadow: row.better === "right" ? `0 0 12px ${rightColor}88` : undefined,
                  }}
                />
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
