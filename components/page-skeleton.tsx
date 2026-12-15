import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

function Block({ className }: { className?: string }) {
  return <Skeleton className={cn("rounded-2xl bg-white/[0.04]", className)} />;
}

/** Loading shapes that match the real layouts, so nothing jumps when data lands. */
export function PageSkeleton({ variant }: { variant: "squad" | "player" | "match" | "compare" }) {
  return (
    <div className="flex flex-col gap-6 sm:gap-8" aria-busy="true" aria-label="Loading">
      {variant === "squad" && (
        <>
          <div className="space-y-3">
            <Block className="h-3 w-24 rounded-md" />
            <Block className="h-11 w-56 rounded-lg" />
            <Block className="h-4 w-72 max-w-full rounded-md" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <Block key={i} className="h-56" />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-5">
            <Block className="h-96 lg:col-span-3" />
            <Block className="h-96 lg:col-span-2" />
          </div>
        </>
      )}
      {variant === "player" && (
        <>
          <Block className="h-52 rounded-3xl" />
          <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 3 }, (_, i) => (
              <Block key={i} className="h-20" />
            ))}
          </div>
          <Block className="h-80" />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            {Array.from({ length: 10 }, (_, i) => (
              <Block key={i} className="h-24" />
            ))}
          </div>
        </>
      )}
      {variant === "match" && (
        <>
          <Block className="h-64 rounded-3xl" />
          <div className="grid gap-4 lg:grid-cols-2">
            <Block className="h-56" />
            <Block className="h-56" />
          </div>
          <Block className="h-96" />
        </>
      )}
      {variant === "compare" && (
        <>
          <Block className="h-20 w-72 max-w-full rounded-lg" />
          <div className="grid gap-3 md:grid-cols-2">
            <Block className="h-20" />
            <Block className="h-20" />
          </div>
          <Block className="h-64 rounded-3xl" />
          <div className="grid gap-4 lg:grid-cols-5">
            <Block className="h-96 lg:col-span-2" />
            <Block className="h-96 lg:col-span-3" />
          </div>
        </>
      )}
    </div>
  );
}
