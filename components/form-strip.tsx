import type { MatchResult } from "@/lib/domain";
import { cn } from "@/lib/utils";

/** Last results as pips, oldest first. Win/loss is carried by height and label, not color alone. */
export function FormStrip({ results, className }: { results: readonly MatchResult[]; className?: string }) {
  const wins = results.filter((r) => r === "win").length;
  return (
    <div
      className={cn("flex items-end gap-[3px]", className)}
      role="img"
      aria-label={`Last ${results.length}: ${wins} wins, ${results.length - wins} losses, oldest first`}
    >
      {results.map((r, i) => (
        <span
          key={i}
          className={cn(
            "w-1.5 rounded-[2px]",
            r === "win" ? "h-4 bg-win shadow-[0_0_8px_-1px] shadow-win/60" : "h-2 bg-loss/80",
          )}
        />
      ))}
    </div>
  );
}
