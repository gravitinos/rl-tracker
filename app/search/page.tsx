import type { Metadata } from "next";
import { Eyebrow } from "@/components/panel";
import { SearchPanel } from "@/components/search-panel";
import { isPlatform } from "@/lib/domain";

export const metadata: Metadata = { title: "Find a player" };

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const { q, platform } = await searchParams;
  const query = typeof q === "string" ? q : "";
  const initialPlatform = typeof platform === "string" && isPlatform(platform) ? platform : "all";
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <div>
        <Eyebrow>Search</Eyebrow>
        <h1 className="mt-2 font-display text-4xl font-bold tracking-tight">Find a player</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Search recent ballchasing.com replays by in-game name, then add them to the squad.
        </p>
      </div>
      <div className="glass rounded-2xl p-4 sm:p-5">
        <SearchPanel initialQuery={query} initialPlatform={initialPlatform} syncUrl />
      </div>
    </div>
  );
}
