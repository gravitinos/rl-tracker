"use client";

import { useState } from "react";
import { WinRateBars, type WinRateBar } from "@/components/charts/trend-charts";
import { Segmented } from "@/components/segmented";

export type PlaylistLeaderboard = { playlist: string; label: string; bars: WinRateBar[] };

/** Win rate per member in one playlist at a time. */
export function PlaylistLeaders({ boards }: { boards: PlaylistLeaderboard[] }) {
  const [active, setActive] = useState(boards[0]?.playlist ?? "");
  const board = boards.find((b) => b.playlist === active) ?? boards[0];
  if (!board) return null;
  return (
    <div className="flex flex-col gap-4">
      <Segmented
        label="Playlist"
        size="sm"
        value={board.playlist}
        onChange={setActive}
        options={boards.map((b) => ({ value: b.playlist, label: b.label }))}
      />
      <WinRateBars key={board.playlist} bars={board.bars} height={Math.max(150, board.bars.length * 38 + 30)} />
    </div>
  );
}
