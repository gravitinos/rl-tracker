"use client";

import { SearchIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { SearchPanel } from "@/components/search-panel";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/** Header search: a button (and ⌘K or /) that opens the search panel in a dialog. */
export function SearchDialog({ variant = "header" }: { variant?: "header" | "cta" }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (variant !== "header") return;
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const typing = target?.closest("input, textarea, [contenteditable=true]");
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        setOpen(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [variant]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        className={cn(
          variant === "header"
            ? "group inline-flex h-9 items-center gap-2 rounded-xl border border-white/10 bg-white/4 px-2.5 text-sm text-muted-foreground transition-colors hover:border-white/20 hover:text-foreground sm:w-56 sm:px-3"
            : "inline-flex h-10 items-center gap-2 rounded-lg border border-white/12 bg-white/5 px-4 text-sm font-semibold text-foreground transition-colors hover:bg-white/10",
        )}
        aria-label="Search players"
      >
        <SearchIcon className="size-4" />
        {variant === "header" ? (
          <>
            <span className="hidden sm:inline">Find a player…</span>
            <kbd className="ml-auto hidden rounded-md border border-white/10 px-1.5 py-0.5 font-mono text-[10px] text-faint sm:inline">
              ⌘K
            </kbd>
          </>
        ) : (
          "Add player"
        )}
      </DialogTrigger>
      <DialogContent className="top-[12vh] max-h-[80vh] translate-y-0 gap-3 overflow-hidden border border-white/10 bg-popover/95 p-4 backdrop-blur-xl sm:max-w-xl sm:p-5">
        <div className="pr-8">
          <DialogTitle className="font-display text-lg font-semibold tracking-wide">Find a player</DialogTitle>
          <DialogDescription className="mt-1 text-xs">
            Search recent ballchasing.com replays by name, then add them to the squad.
          </DialogDescription>
        </div>
        <div className="-mx-1 min-h-0 overflow-y-auto px-1 pb-1">
          <SearchPanel onNavigate={() => setOpen(false)} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
