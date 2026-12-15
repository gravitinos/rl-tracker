"use client";

import { useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Shared chart chrome: recessive axes and grid, one tooltip shell, one legend style. */
export const AXIS_TICK = { fill: "#8b93a7", fontSize: 11 } as const;
export const GRID_STROKE = "rgb(255 255 255 / 0.06)";
export const AXIS_STROKE = "rgb(255 255 255 / 0.14)";
export const CURSOR = { stroke: "rgb(255 255 255 / 0.25)", strokeWidth: 1 } as const;

export function useChartAnimation(): boolean {
  return !useReducedMotion();
}

export function TooltipCard({ title, children }: { title?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-36 rounded-xl border border-white/10 bg-[#0d1220]/95 px-3 py-2 text-xs shadow-2xl backdrop-blur-md">
      {title && <div className="mb-1.5 font-medium text-muted-foreground">{title}</div>}
      <div className="flex flex-col gap-1">{children}</div>
    </div>
  );
}

export function TooltipRow({ color, label, value }: { color?: string; label: ReactNode; value: ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      {color && <span className="size-2 shrink-0 rounded-full" style={{ background: color }} />}
      <span className="text-muted-foreground">{label}</span>
      <span className="ml-auto pl-3 font-medium text-foreground tabular-nums">{value}</span>
    </div>
  );
}

/** Legend chips; clickable when `onToggle` is given (series on/off). */
export function LegendChips({
  items,
  hidden,
  onToggle,
  className,
}: {
  items: { id: string; label: string; color: string }[];
  hidden?: ReadonlySet<string>;
  onToggle?: (id: string) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {items.map((item) => {
        const off = hidden?.has(item.id) ?? false;
        const content = (
          <>
            <span
              className="h-0.5 w-3 rounded-full transition-opacity"
              style={{ background: item.color, opacity: off ? 0.3 : 1 }}
            />
            <span>{item.label}</span>
          </>
        );
        const base = "inline-flex h-7 items-center gap-1.5 rounded-lg border px-2 text-xs transition-colors";
        return onToggle ? (
          <button
            key={item.id}
            type="button"
            aria-pressed={!off}
            onClick={() => onToggle(item.id)}
            className={cn(
              base,
              off
                ? "border-white/6 text-faint line-through decoration-white/20"
                : "border-white/12 bg-white/5 text-foreground hover:bg-white/8",
            )}
          >
            {content}
          </button>
        ) : (
          <span key={item.id} className={cn(base, "border-white/8 text-muted-foreground")}>
            {content}
          </span>
        );
      })}
    </div>
  );
}

export function ChartEmpty({ children, height = 220 }: { children: ReactNode; height?: number }) {
  return (
    <div
      className="flex items-center justify-center rounded-xl border border-dashed border-white/10 px-6 text-center text-sm text-muted-foreground"
      style={{ height }}
    >
      {children}
    </div>
  );
}
