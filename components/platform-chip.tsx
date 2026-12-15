import { PLATFORMS, type Platform } from "@/lib/domain";
import { cn } from "@/lib/utils";

export function PlatformChip({ platform, className }: { platform: Platform; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center rounded-md border border-white/10 bg-white/5 px-1.5 font-display text-[10px] font-semibold tracking-[0.12em] text-muted-foreground uppercase",
        className,
      )}
    >
      {PLATFORMS[platform].short}
    </span>
  );
}
