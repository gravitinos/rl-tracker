import { FormStrip } from "@/components/form-strip";
import type { Session } from "@/lib/analytics";
import { PLAYLISTS } from "@/lib/domain";
import { formatDateTime } from "@/lib/ui";
import { cn } from "@/lib/utils";

/** Play sessions (games less than 45 minutes apart), newest first. */
export function SessionList({ sessions }: { sessions: Session[] }) {
  if (sessions.length === 0) return <p className="text-sm text-muted-foreground">No sessions yet.</p>;
  return (
    <ul className="flex flex-col divide-y divide-white/6">
      {[...sessions].reverse().map((s) => (
        <li key={s.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium">{formatDateTime(s.startedAt)}</div>
            <div className="truncate text-xs text-muted-foreground">
              {s.games} game{s.games === 1 ? "" : "s"} · {s.playlists.map((p) => PLAYLISTS[p].short).join(", ")}
            </div>
          </div>
          <FormStrip results={s.results.slice(-12)} className="hidden sm:flex" />
          <span
            className={cn(
              "w-14 text-right font-display text-base font-semibold tabular-nums",
              s.winRate >= 0.5 ? "text-win" : "text-loss",
            )}
          >
            {s.wins}–{s.losses}
          </span>
        </li>
      ))}
    </ul>
  );
}
