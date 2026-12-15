import { POTETO_PROFILE_URL } from "@/lib/poteto";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-white/6">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-faint sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="max-w-xl leading-relaxed">
          Stats come from replays uploaded to{" "}
          <a href="https://ballchasing.com" target="_blank" rel="noreferrer" className="text-muted-foreground hover:text-foreground">
            ballchasing.com
          </a>{" "}
          and are counted across synced replays, not lifetime. Not affiliated with Psyonix or Epic Games.
        </p>
        <p>
          phrases courtesy of{" "}
          <a href={POTETO_PROFILE_URL} target="_blank" rel="noreferrer" className="text-muted-foreground hover:text-foreground">
            @poteto
          </a>
        </p>
      </div>
    </footer>
  );
}
