import { ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import type { SquadGame } from "@/lib/server/service";
import { ROUTES, relativeTime } from "@/lib/ui";
import { cn } from "@/lib/utils";

export function RecentGames({ games, now, colors }: { games: SquadGame[]; now: string; colors: Map<string, string> }) {
  return (
    <ul className="-mx-2 flex flex-col">
      {games.map((game) => {
        const won = game.players.some((p) => p.result === "win");
        const lost = game.players.some((p) => p.result === "loss");
        const rivalry = won && lost;
        return (
          <li key={game.replayId}>
            <Link
              href={ROUTES.match(game.replayId)}
              className="group flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-white/4"
            >
              <span
                className={cn(
                  "flex h-8 w-9 shrink-0 items-center justify-center rounded-lg font-display text-xs font-bold",
                  rivalry ? "bg-blue-team/12 text-blue-soft" : won ? "bg-win/12 text-win" : "bg-loss/12 text-loss",
                )}
              >
                {rivalry ? "VS" : won ? "W" : "L"}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-sm">
                  <span className="truncate font-medium">{game.playlistLabel}</span>
                  {game.overtime && <span className="rounded bg-boost/15 px-1 text-[10px] font-bold text-boost-soft">OT</span>}
                </div>
                <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                  {game.players.map((p) => (
                    <span key={p.key} className="inline-flex min-w-0 items-center gap-1">
                      <span className="size-1.5 shrink-0 rounded-full" style={{ background: colors.get(p.key) }} />
                      <span className="truncate">{p.name}</span>
                      {p.mvp && <span className="text-[10px] font-bold text-boost-soft">MVP</span>}
                    </span>
                  ))}
                </div>
              </div>
              <span className="shrink-0 text-xs text-faint tabular-nums">{relativeTime(game.playedAt, now)}</span>
              <ChevronRightIcon className="size-4 shrink-0 text-faint transition-colors group-hover:text-foreground" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
