/**
 * Server-side shaping from service view models to chart props, so client
 * chart components receive only what they draw.
 */
import type { PlaylistSummary, RankSeries } from "@/lib/analytics";
import type { RankChartSeries } from "@/components/charts/rank-history-chart";
import type { WinRateBar } from "@/components/charts/trend-charts";
import { ServiceError } from "@/lib/server/service";
import { playlistColor } from "@/lib/ui";

export function rankChartSeries(series: RankSeries[]): RankChartSeries[] {
  return series.map((s) => ({
    id: s.playlist,
    label: s.short,
    color: playlistColor(s.playlist),
    points: s.points.map((p) => ({ t: Date.parse(p.playedAt), score: p.rankScore, label: p.label })),
  }));
}

export function playlistWinBars(playlists: PlaylistSummary[]): WinRateBar[] {
  return playlists
    .filter((p) => p.winRate !== null)
    .map((p) => ({ id: p.playlist, label: p.short, winRate: p.winRate!, games: p.games, color: playlistColor(p.playlist) }));
}

/** The ranked playlist with the most ranked games: the rank to headline. */
export function headline(playlists: PlaylistSummary[]): PlaylistSummary | null {
  return (
    playlists
      .filter((p) => p.currentRank)
      .sort((a, b) => b.timeline.length - a.timeline.length || b.lastPlayedAt.localeCompare(a.lastPlayedAt))[0] ?? null
  );
}

/** A malformed key in the URL is a missing page, not a crash. */
export async function orNotFound<T>(load: () => Promise<T | null>): Promise<T | null> {
  try {
    return await load();
  } catch (error) {
    if (error instanceof ServiceError && error.kind === "invalid-input") return null;
    throw error;
  }
}
