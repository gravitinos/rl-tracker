"use client";

import { RefreshCwIcon, Trash2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { PotetoPhrase } from "@/components/poteto";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { SquadSyncResult, SyncResult } from "@/lib/server/service";
import { ROUTES } from "@/lib/ui";
import { cn } from "@/lib/utils";

type ApiError = { error: string };

async function post<T>(url: string, init?: RequestInit): Promise<{ status: number; body: T | ApiError }> {
  const res = await fetch(url, { method: "POST", ...init });
  const body = (await res.json().catch(() => ({ error: "Unexpected response" }))) as T | ApiError;
  return { status: res.status, body };
}

function isError(body: unknown): body is ApiError {
  return typeof body === "object" && body !== null && "error" in body;
}

/** One toast that starts as "megacooking" and resolves to the sync's own message. */
export function toastSyncResult(id: string | number, result: SyncResult) {
  if (result.status === "cooldown") {
    toast.info("Cooling down", { id, description: result.message });
    return;
  }
  if (result.status === "not-in-squad") {
    toast.error("Not in the squad", { id, description: result.message });
    return;
  }
  const { outcome } = result;
  if (outcome.status === "error") toast.error("Sync failed", { id, description: result.message });
  else if (outcome.newReplays > 0)
    toast.success(<PotetoPhrase id="nowWereTalking" />, { id, description: result.message });
  else toast.success("Up to date", { id, description: result.message });
}

function useSpin() {
  const [busy, setBusy] = useState(false);
  const [refreshing, startTransition] = useTransition();
  return { busy: busy || refreshing, setBusy, startTransition };
}

export function SyncPlayerButton({ playerKey, name, className }: { playerKey: string; name: string; className?: string }) {
  const router = useRouter();
  const { busy, setBusy, startTransition } = useSpin();

  async function run() {
    setBusy(true);
    const id = toast.loading(<PotetoPhrase id="megacooking" />, { description: `Pulling ${name}'s replays from ballchasing.com…` });
    try {
      const { body } = await post<SyncResult>(`/api/sync/${encodeURIComponent(playerKey)}`);
      if (isError(body)) toast.error("Sync failed", { id, description: body.error });
      else toastSyncResult(id, body);
      startTransition(() => router.refresh());
    } catch {
      toast.error("Sync failed", { id, description: "Network error. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button onClick={run} disabled={busy} size="lg" className={cn("h-10 gap-2 px-4 font-semibold", className)}>
      <RefreshCwIcon className={cn(busy && "animate-spin")} />
      {busy ? "Syncing…" : "Sync now"}
    </Button>
  );
}

export function SyncSquadButton({ className }: { className?: string }) {
  const router = useRouter();
  const { busy, setBusy, startTransition } = useSpin();

  async function run() {
    setBusy(true);
    const id = toast.loading(<PotetoPhrase id="megacooking" />, { description: "Syncing every squad member from ballchasing.com…" });
    try {
      const { body } = await post<SquadSyncResult>("/api/sync");
      if (isError(body)) {
        toast.error("Sync failed", { id, description: body.error });
      } else {
        const { totals, results } = body;
        const cooling = results.flatMap((r) => (r.status === "cooldown" ? [r.retryInSeconds] : []));
        if (totals.cooldown === totals.players && totals.players > 0) {
          toast.info("Squad synced moments ago", { id, description: `Try again in ${Math.max(...cooling)}s.` });
        } else {
          const parts = [
            `${totals.newReplays} new replay${totals.newReplays === 1 ? "" : "s"} across ${totals.players - totals.cooldown} player${totals.players - totals.cooldown === 1 ? "" : "s"}.`,
            totals.cooldown > 0 ? `${totals.cooldown} still cooling down.` : "",
            totals.errors > 0 ? `${totals.errors} failed.` : "",
          ].filter(Boolean);
          const title = totals.newReplays > 0 ? <PotetoPhrase id="nowWereTalking" /> : "Squad is up to date";
          (totals.errors > 0 ? toast.warning : toast.success)(title, { id, description: parts.join(" ") });
        }
      }
      startTransition(() => router.refresh());
    } catch {
      toast.error("Sync failed", { id, description: "Network error. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button onClick={run} disabled={busy} size="lg" className={cn("h-10 gap-2 px-4 font-semibold", className)}>
      <RefreshCwIcon className={cn(busy && "animate-spin")} />
      {busy ? "Syncing…" : "Sync squad"}
    </Button>
  );
}

export function RemovePlayerButton({ playerKey, name }: { playerKey: string; name: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function remove() {
    setBusy(true);
    try {
      const res = await fetch(`/api/squad/${encodeURIComponent(playerKey)}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      toast.success(`Removed ${name}`, { description: "Add them back from search any time." });
      router.push(ROUTES.squad);
      router.refresh();
    } catch {
      toast.error("Could not remove player", { description: "Try again in a moment." });
      setBusy(false);
    }
  }

  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button variant="ghost" size="lg" className="h-10 gap-2 px-3 text-muted-foreground hover:text-destructive">
            <Trash2Icon />
            <span className="sr-only sm:not-sr-only">Remove</span>
          </Button>
        }
      />
      <DialogContent className="border border-white/10 bg-popover shadow-2xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-lg">Remove {name} from the squad?</DialogTitle>
          <DialogDescription>
            They disappear from squad charts and comparisons. You can add them back from search any time.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="border-white/8 bg-white/3">
          <DialogClose render={<Button variant="outline">Cancel</Button>} />
          <Button variant="destructive" onClick={remove} disabled={busy}>
            {busy ? "Removing…" : "Remove"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
