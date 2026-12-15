import { initials } from "@/lib/ui";
import { cn } from "@/lib/utils";

export function PlayerAvatar({
  name,
  color,
  size = "md",
  className,
}: {
  name: string;
  color: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center rounded-xl font-display font-bold text-white",
        size === "sm" && "size-8 text-xs",
        size === "md" && "size-11 text-sm",
        size === "lg" && "size-16 rounded-2xl text-xl",
        className,
      )}
      style={{
        background: `linear-gradient(145deg, ${color}, ${color}55)`,
        boxShadow: `inset 0 1px 0 rgb(255 255 255 / 0.25), 0 8px 24px -10px ${color}`,
      }}
    >
      {initials(name)}
    </span>
  );
}
