"use client";

import { CheckIcon, CopyIcon, PlusIcon, SearchIcon, UsersIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { PlatformChip } from "@/components/platform-chip";
import { PotetoPhrase } from "@/components/poteto";
import { RankBadge } from "@/components/rank-badge";
import { Segmented } from "@/components/segmented";
import { toastSyncResult } from "@/components/sync-actions";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PLATFORMS, PLAYLISTS, rankName, type Platform, type PlayerCandidate } from "@/lib/domain";
import type { SearchView, SyncResult } from "@/lib/server/service";
import { ROUTES, relativeTime } from "@/lib/ui";
import { cn } from "@/lib/utils";

type PlatformFilter = Platform | "all";

const PLATFORM_OPTIONS: { value: PlatformFilter; label: string }[] = [
  { value: "all", label: "All" },
  ...(Object.keys(PLATFORMS) as Platform[]).map((p) => ({
    value: p,
    label: p === "ps4" ? "PSN" : PLATFORMS[p].label,
  })),
];

/** A finished request, tagged with the query it answers. Idle and loading are derived, not stored. */
type Answer = { key: string } & ({ status: "done"; view: SearchView } | { status: "error"; message: string });

/** Player search over recent ballchasing replays. Used by the header dialog and /search. */
export function SearchPanel({
  initialQuery = "",
  initialPlatform = "all",
  syncUrl = false,
  autoFocus = true,
  onNavigate,
}: {
  initialQuery?: string;
  initialPlatform?: PlatformFilter;
  /** Mirror the query into /search?q=&platform= so the view can be shared. */
  syncUrl?: boolean;
  autoFocus?: boolean;
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [platform, setPlatform] = useState<PlatformFilter>(initialPlatform);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [added, setAdded] = useState<Set<string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);
  const trimmed = query.trim();
  const requestKey = `${platform}|${trimmed}`;
  const state =
    trimmed.length < 2
      ? ({ status: "idle" } as const)
      : answer?.key === requestKey
        ? answer
        : ({ status: "loading" } as const);

  useEffect(() => {
    if (syncUrl) {
      const params = new URLSearchParams();
      if (trimmed) params.set("q", trimmed);
      if (platform !== "all") params.set("platform", platform);
      const qs = params.toString();
      window.history.replaceState(null, "", qs ? `/search?${qs}` : "/search");
    }
    if (trimmed.length < 2) return;
    const key = `${platform}|${trimmed}`;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: trimmed });
        if (platform !== "all") params.set("platform", platform);
        const res = await fetch(`/api/search?${params}`, { signal: controller.signal });
        const body = await res.json();
        if (!res.ok) setAnswer({ key, status: "error", message: body.error ?? "Search failed." });
        else setAnswer({ key, status: "done", view: body as SearchView });
      } catch {
        if (!controller.signal.aborted) setAnswer({ key, status: "error", message: "Network error. Try again." });
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed, platform, syncUrl]);

  async function add(candidate: PlayerCandidate) {
    setAdding(candidate.key);
    const id = toast.loading(<PotetoPhrase id="megacooking" />, {
      description: `Adding ${candidate.name} and pulling their replays…`,
    });
    try {
      const res = await fetch("/api/squad", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ key: candidate.key, name: candidate.name }),
      });
      const body = await res.json();
      if (!res.ok) {
        toast.error("Could not add player", { id, description: body.error ?? "Try again in a moment." });
        return;
      }
      setAdded((prev) => new Set(prev).add(candidate.key));
      toastSyncResult(id, (body as { sync: SyncResult }).sync);
      router.refresh();
    } catch {
      toast.error("Could not add player", { id, description: "Network error. Try again." });
    } finally {
      setAdding(null);
    }
  }

  return (
    <div className="flex min-h-0 flex-col gap-3">
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          ref={inputRef}
          autoFocus={autoFocus}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search a player name…"
          aria-label="Player name"
          spellCheck={false}
          autoComplete="off"
          className="h-12 w-full rounded-xl border border-white/10 bg-black/30 pr-4 pl-10 text-base text-foreground outline-none placeholder:text-faint transition-shadow focus:border-boost/60 focus:shadow-[0_0_0_3px_rgb(255_122_26/0.18)]"
        />
      </div>
      <Segmented label="Platform" value={platform} onChange={setPlatform} options={PLATFORM_OPTIONS} size="sm" />
      <div className="min-h-0 flex-1" aria-live="polite">
        {state.status === "idle" && (
          <Hint>
            {trimmed.length === 1
              ? "Keep typing: at least 2 characters."
              : "Finds players in recent replays uploaded to ballchasing.com, then adds them to the squad."}
          </Hint>
        )}
        {state.status === "loading" && <ResultSkeleton />}
        {state.status === "error" && <Hint tone="error">{state.message}</Hint>}
        {state.status === "done" && state.view.candidates.length === 0 && (
          <Hint>
            No one named “{state.view.query}” in recent replays
            {state.view.platform ? ` on ${PLATFORMS[state.view.platform].label}` : ""}. Players only show up after a
            replay with them is uploaded to ballchasing.com.
          </Hint>
        )}
        {state.status === "done" && state.view.candidates.length > 0 && (
          <ul className="flex flex-col gap-2">
            {state.view.candidates.map((c) => (
              <CandidateRow
                key={c.key}
                candidate={c}
                now={state.view.generatedAt}
                inSquad={c.inSquad || added.has(c.key)}
                busy={adding === c.key}
                disabled={adding !== null}
                onAdd={() => add(c)}
                onNavigate={onNavigate}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function CandidateRow({
  candidate: c,
  now,
  inSquad,
  busy,
  disabled,
  onAdd,
  onNavigate,
}: {
  candidate: PlayerCandidate;
  now: string;
  inSquad: boolean;
  busy: boolean;
  disabled: boolean;
  onAdd: () => void;
  onNavigate?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <li className="flex items-center gap-3 rounded-xl border border-white/8 bg-white/3 p-3 transition-colors hover:border-white/14 hover:bg-white/5">
      <RankBadge rank={c.lastSeenRank} size={36} />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate font-medium text-foreground">{c.name}</span>
          <PlatformChip platform={c.platform} />
        </div>
        <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(c.platformId);
              setCopied(true);
              setTimeout(() => setCopied(false), 1200);
            }}
            className="inline-flex max-w-36 items-center gap-1 font-mono text-[11px] text-faint hover:text-foreground"
            title="Copy platform id"
          >
            <span className="truncate">{c.platformId}</span>
            {copied ? <CheckIcon className="size-3 shrink-0" /> : <CopyIcon className="size-3 shrink-0" />}
          </button>
          {c.lastSeenRank && c.lastSeenPlaylist && (
            <span>
              {rankName(c.lastSeenRank)} · {PLAYLISTS[c.lastSeenPlaylist].short}
            </span>
          )}
          <span className="tabular-nums">
            {c.replayCount} replay{c.replayCount === 1 ? "" : "s"} · seen {relativeTime(c.lastSeenAt, now)}
          </span>
        </div>
      </div>
      {inSquad ? (
        <Link
          href={ROUTES.player(c.key)}
          onClick={onNavigate}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-white/10 px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <UsersIcon className="size-3.5" />
          In squad
        </Link>
      ) : (
        <Button onClick={onAdd} disabled={disabled} className="h-8 shrink-0 gap-1 px-2.5 font-semibold">
          <PlusIcon />
          {busy ? "Adding…" : "Add"}
        </Button>
      )}
    </li>
  );
}

function Hint({ children, tone }: { children: React.ReactNode; tone?: "error" }) {
  return (
    <p
      className={cn(
        "rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-sm leading-relaxed text-muted-foreground",
        tone === "error" && "border-destructive/40 text-destructive",
      )}
    >
      {children}
    </p>
  );
}

function ResultSkeleton() {
  return (
    <ul className="flex flex-col gap-2" aria-label="Searching">
      {[0, 1, 2].map((i) => (
        <li key={i} className="flex items-center gap-3 rounded-xl border border-white/6 p-3">
          <Skeleton className="h-10 w-9 rounded-lg bg-white/6" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-40 bg-white/6" />
            <Skeleton className="h-3 w-56 max-w-full bg-white/5" />
          </div>
          <Skeleton className="h-8 w-16 rounded-lg bg-white/6" />
        </li>
      ))}
    </ul>
  );
}
