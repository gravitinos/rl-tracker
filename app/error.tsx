"use client";

import { RotateCcwIcon } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;

  return (
    <section className="mx-auto flex max-w-lg flex-col items-center py-16 text-center sm:py-24">
      <p className="font-display text-sm font-bold tracking-[0.2em] text-loss uppercase">Kickoff failed</p>
      <h1 className="mt-3 font-display text-3xl font-semibold">Something broke loading this page</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Usually a hiccup talking to ballchasing.com or the database. Trying again often fixes it.
      </p>
      {digest && <p className="mt-2 font-mono text-[11px] text-faint">ref {digest}</p>}
      <div className="mt-8 flex gap-2">
        <Button onClick={() => retry()} size="lg" className="h-10 gap-2 px-4 font-semibold">
          <RotateCcwIcon />
          Try again
        </Button>
        <Link
          href="/"
          className="inline-flex h-10 items-center rounded-lg border border-white/12 bg-white/5 px-4 text-sm font-semibold hover:bg-white/10"
        >
          Back to the squad
        </Link>
      </div>
    </section>
  );
}
