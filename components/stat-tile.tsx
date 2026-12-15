import type { ReactNode } from "react";
import { CountUp } from "@/components/motion";
import { cn } from "@/lib/utils";

export function StatTile({
  label,
  value,
  sub,
  accent,
  className,
}: {
  label: ReactNode;
  value: string;
  sub?: ReactNode;
  accent?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("glass relative min-w-0 overflow-hidden rounded-2xl p-4", accent && "border-boost/30", className)}>
      {accent && <div className="pointer-events-none absolute -top-10 -right-10 size-28 rounded-full bg-boost/20 blur-2xl" />}
      <div className="truncate text-xs text-muted-foreground">{label}</div>
      <div
        className={cn(
          "mt-1.5 font-display text-2xl leading-none font-bold tracking-tight tabular-nums sm:text-[1.75rem]",
          accent ? "text-gradient-boost" : "text-foreground",
        )}
      >
        <CountUp text={value} />
      </div>
      {sub && <div className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-faint">{sub}</div>}
    </div>
  );
}
