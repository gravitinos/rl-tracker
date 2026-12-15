import Link from "next/link";
import type { DataMode } from "@/lib/domain";
import { cn } from "@/lib/utils";
import { NavLinks } from "./nav-links";
import { SearchDialog } from "./search-dialog";

export function SiteHeader({ mode }: { mode: DataMode }) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/6 bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4 sm:gap-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2" aria-label="RL Squad home">
          <Logo />
          <span className="hidden font-display text-lg font-bold tracking-wide sm:inline">
            RL <span className="text-gradient-boost">Squad</span>
          </span>
        </Link>
        <ModeBadge mode={mode} />
        <div className="ml-1 sm:ml-4">
          <NavLinks />
        </div>
        <div className="ml-auto">
          <SearchDialog />
        </div>
      </div>
    </header>
  );
}

function ModeBadge({ mode }: { mode: DataMode }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center gap-1 rounded-md px-1.5 font-display text-[10px] font-bold tracking-[0.16em]",
        mode === "demo"
          ? "border border-boost/40 bg-boost/10 text-boost-soft"
          : "border border-win/40 bg-win/10 text-win",
      )}
    >
      {mode === "live" && <span className="size-1.5 animate-pulse rounded-full bg-win" />}
      {mode === "demo" ? "DEMO" : "LIVE"}
    </span>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden>
      <defs>
        <linearGradient id="logo-flame" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#ff5a1a" />
          <stop offset="1" stopColor="#ffc45c" />
        </linearGradient>
        <linearGradient id="logo-ball" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8fd3ff" />
          <stop offset="1" stopColor="#2f6bff" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="#0d1322" />
      <path d="M4 21c4-1 7-3.5 9-7.5 1 3 .5 5-1 7 2.5-.5 4.5-2 6-4-.5 4-3 7.5-8 8.5-3 .5-5-.8-6-4Z" fill="url(#logo-flame)" />
      <circle cx="21.5" cy="12" r="6" fill="url(#logo-ball)" />
      <path d="M17 10.5c3 1 6 1 9-.5M18.5 15.5c2-1.6 4.5-2 7-1.2M21.5 6.2c-1.2 2-1.5 4-.7 5.8" stroke="#0d1322" strokeWidth="1.1" fill="none" strokeLinecap="round" opacity=".55" />
    </svg>
  );
}
