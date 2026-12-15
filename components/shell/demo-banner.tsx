import { FlaskConicalIcon } from "lucide-react";

export function DemoBanner() {
  return (
    <div role="status" className="border-b border-boost/20 bg-gradient-to-r from-boost/12 via-boost/6 to-transparent">
      <p className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-1.5 text-xs text-boost-soft sm:px-6">
        <FlaskConicalIcon className="size-3.5 shrink-0" />
        <span>Demo data — add BALLCHASING_API_KEY to sync real players</span>
      </p>
    </div>
  );
}
