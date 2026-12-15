/**
 * UI-only helpers shared by server and client components: routes, formatting
 * and the color registry. No server imports, so client components can use it.
 */
import { DISPLAY_TIME_ZONE } from "@/lib/analytics";
import { RANK_TIERS, type MatchResult, type PlaylistId, type RankFamily } from "@/lib/domain";

export const ROUTES = {
  squad: "/",
  player: (key: string) => `/player/${encodeURIComponent(key)}`,
  playlist: (key: string, playlist: PlaylistId) => `/player/${encodeURIComponent(key)}/${playlist}`,
  match: (replayId: string) => `/match/${encodeURIComponent(replayId)}`,
  compare: (a?: string, b?: string) => {
    const params = new URLSearchParams();
    if (a) params.set("a", a);
    if (b) params.set("b", b);
    const qs = params.toString();
    return qs ? `/compare?${qs}` : "/compare";
  },
} as const;

/** Route segments arrive percent-encoded (`steam%3A123`). */
export function decodeSegment(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Squad member colors, by squad order so a color follows its player across
 * pages. Slot 1 and 2 are the team accents; the order passes the dataviz
 * palette validator (dark mode, adjacent pairs) on this app's surface.
 */
export const SQUAD_COLORS = ["#f26b1d", "#338ced", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"];

export function squadColor(index: number): string {
  return SQUAD_COLORS[index % SQUAD_COLORS.length];
}

export const TEAM_COLORS = { orange: "#f26b1d", blue: "#338ced" } as const;

export const RANK_FAMILY_STYLE: Record<RankFamily, { from: string; to: string; ink: string; label: string }> = {
  unranked: { from: "#3a4152", to: "#5b6478", ink: "#c9cfdb", label: "Unranked" },
  bronze: { from: "#7a4423", to: "#d08b55", ink: "#fff1e4", label: "Bronze" },
  silver: { from: "#5f6b7e", to: "#d4dce8", ink: "#141923", label: "Silver" },
  gold: { from: "#9a6a07", to: "#ffd560", ink: "#2a1a00", label: "Gold" },
  platinum: { from: "#167f8a", to: "#8eeee6", ink: "#05272b", label: "Platinum" },
  diamond: { from: "#1f4fd6", to: "#8fb8ff", ink: "#f3f7ff", label: "Diamond" },
  champion: { from: "#5b25c9", to: "#c49bff", ink: "#fbf6ff", label: "Champion" },
  "grand-champion": { from: "#a3142c", to: "#ff7d8f", ink: "#fff4f5", label: "Grand Champion" },
  ssl: { from: "#c9d3ea", to: "#ffffff", ink: "#11141c", label: "Supersonic Legend" },
};

const dateTime = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: DISPLAY_TIME_ZONE,
});

const dateLong = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: DISPLAY_TIME_ZONE,
});

export function formatDateTime(iso: string): string {
  return dateTime.format(new Date(iso));
}

export function formatDateLong(iso: string): string {
  return dateLong.format(new Date(iso));
}

/** "3h ago", measured against the view's own clock so server and client agree. */
export function relativeTime(iso: string, now: string): string {
  const seconds = Math.max(0, (Date.parse(now) - Date.parse(iso)) / 1000);
  if (seconds < 60) return "just now";
  const minutes = seconds / 60;
  if (minutes < 60) return `${Math.floor(minutes)}m ago`;
  const hours = minutes / 60;
  if (hours < 24) return `${Math.floor(hours)}h ago`;
  const days = hours / 24;
  if (days < 30) return `${Math.floor(days)}d ago`;
  return formatDateLong(iso);
}

export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? "?").slice(0, 2);
  return letters.toUpperCase();
}

export function recordLabel(wins: number, losses: number): string {
  return `${wins}–${losses}`;
}

export const RESULT_LABEL: Record<MatchResult, string> = { win: "W", loss: "L" };

const PLAYLIST_COLOR_ORDER: PlaylistId[] = [
  "ranked-doubles",
  "ranked-standard",
  "ranked-duels",
  "ranked-solo-standard",
  "ranked-hoops",
  "ranked-rumble",
  "ranked-dropshot",
  "ranked-snowday",
];

/** A playlist keeps one color in every chart; the ranked core gets the first slots. */
export function playlistColor(playlist: PlaylistId): string {
  const i = PLAYLIST_COLOR_ORDER.indexOf(playlist);
  return i === -1 ? "#8b93a7" : SQUAD_COLORS[i];
}

const FAMILY_SHORT: Record<RankFamily, string> = {
  unranked: "Unr",
  bronze: "Brz",
  silver: "Slv",
  gold: "Gold",
  platinum: "Plat",
  diamond: "Dia",
  champion: "Champ",
  "grand-champion": "GC",
  ssl: "SSL",
};

/** Compact tier label for chart axes, e.g. "Champ II". */
export function tierShort(tier: number): string {
  if (tier <= 0) return "Unr";
  if (tier >= 22) return "SSL";
  const family = RANK_TIERS[tier].family;
  return `${FAMILY_SHORT[family]} ${["I", "II", "III"][(tier - 1) % 3]}`;
}

/** Compact rank for tight spaces, e.g. "Champ I · D2". */
export function rankShort(rank: { tier: number; division: number | null }): string {
  const base = tierShort(rank.tier);
  return rank.division && rank.tier > 0 && rank.tier < 22 ? `${base} · D${rank.division}` : base;
}
