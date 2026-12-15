import Link from "next/link";
import { PotetoPhrase } from "@/components/poteto";

export default function NotFound() {
  return (
    <section className="mx-auto flex max-w-lg flex-col items-center py-16 text-center sm:py-24">
      <div className="relative">
        <div className="pointer-events-none absolute inset-0 -z-10 rounded-full bg-boost/20 blur-3xl" />
        <p className="font-display text-8xl font-bold tracking-tight sm:text-9xl">
          4<span className="text-gradient-boost">0</span>4
        </p>
      </div>
      <h1 className="mt-4 font-display text-2xl font-semibold">Whiffed it</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        That page, player or replay is not in this squad. It may have been removed, or the link is off by a character.
      </p>
      <p className="mt-4 text-sm text-faint italic">
        <PotetoPhrase id="skillIssue" />
      </p>
      <Link
        href="/"
        className="mt-8 inline-flex h-10 items-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/85"
      >
        Back to the squad
      </Link>
    </section>
  );
}
