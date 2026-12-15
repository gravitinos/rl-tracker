/**
 * A deterministic fictional Rocket League scene. Games are a pure function of
 * the UTC day they fall on (fixed seed, no Math.random), so the same replay id
 * always describes the same game, and new games appear as real time passes.
 * Output is ballchasing-shaped JSON so it runs through the real parser.
 */
import { PLAYLISTS, RANK_TIERS, type Platform, type PlaylistId } from "@/lib/domain";

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
/** Rank trajectories are measured from here. */
const RANK_ANCHOR_DAY = Math.floor(Date.UTC(2026, 9, 1) / DAY_MS);
export const DEMO_WINDOW_DAYS = 60;
const SEASON = 21;

// ---------------------------------------------------------------------------
// Seeded randomness

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

type Rng = () => number;

function rngFor(seed: string): Rng {
  let a = hash(`rl-tracker-demo:${seed}`);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const int = (rng: Rng, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
const jitter = (rng: Rng, value: number, spread = 0.12) => value * (1 - spread + rng() * spread * 2);

function pickWeighted<T>(rng: Rng, items: readonly (readonly [T, number])[]): T {
  const total = items.reduce((n, [, w]) => n + w, 0);
  let roll = rng() * total;
  for (const [item, weight] of items) {
    roll -= weight;
    if (roll <= 0) return item;
  }
  return items[items.length - 1][0];
}

// ---------------------------------------------------------------------------
// People

type Style = {
  winBase: number;
  /** Relative weight for shots and goals. */
  offense: number;
  /** Mean saves per game. */
  defense: number;
  playmaking: number;
  /** Mean demos inflicted per game. */
  demos: number;
  bpm: number;
  avgSpeed: number;
  supersonic: number;
  defensiveThird: number;
  offensiveThird: number;
  behindBall: number;
  zeroBoost: number;
};

export type DemoPerson = {
  slug: string;
  name: string;
  platform: Platform;
  id: string;
  style: Style;
  /** Rank score at the anchor day and its drift per day, per ranked playlist. */
  ranks: Partial<Record<PlaylistId, { start: number; perDay: number }>>;
  tilts?: boolean;
  squad: boolean;
};

const AVERAGE: Style = {
  winBase: 0.5,
  offense: 1,
  defense: 1.2,
  playmaking: 1,
  demos: 0.7,
  bpm: 380,
  avgSpeed: 1480,
  supersonic: 13,
  defensiveThird: 46,
  offensiveThird: 22,
  behindBall: 72,
  zeroBoost: 12,
};

const person = (p: Omit<DemoPerson, "style"> & { style: Partial<Style> }): DemoPerson => ({
  ...p,
  style: { ...AVERAGE, ...p.style },
});

export const DEMO_PEOPLE: readonly DemoPerson[] = [
  person({
    slug: "dynamo",
    name: "Demo Dynamo",
    platform: "epic",
    id: "demo-0001-dynamo",
    squad: true,
    style: { winBase: 0.52, offense: 1.3, defense: 0.8, demos: 3.2, bpm: 455, avgSpeed: 1610, supersonic: 21, offensiveThird: 31, defensiveThird: 38, behindBall: 63 },
    ranks: {
      "ranked-doubles": { start: 60, perDay: 0.01 },
      "ranked-standard": { start: 64, perDay: 0.02 },
      "ranked-duels": { start: 54, perDay: 0 },
    },
  }),
  person({
    slug: "keeper",
    name: "Captain Keeper",
    platform: "steam",
    id: "demo-0002-keeper",
    squad: true,
    style: { winBase: 0.55, offense: 0.8, defense: 2.6, playmaking: 1.2, demos: 0.3, bpm: 350, avgSpeed: 1420, defensiveThird: 58, offensiveThird: 15, behindBall: 84, zeroBoost: 9 },
    ranks: { "ranked-doubles": { start: 64, perDay: 0.02 }, "ranked-standard": { start: 68, perDay: 0.01 } },
  }),
  person({
    slug: "tilty",
    name: "Tilty McTiltface",
    platform: "ps4",
    id: "Demo_Tilty_0003",
    squad: true,
    tilts: true,
    style: { winBase: 0.5, offense: 1.1, defense: 1.1, demos: 1, bpm: 400, zeroBoost: 17 },
    ranks: { "ranked-doubles": { start: 54, perDay: -0.04 }, "ranked-duels": { start: 48, perDay: -0.03 } },
  }),
  person({
    slug: "cactus",
    name: "Climbing Cactus",
    platform: "xbox",
    id: "demo-0004-cactus",
    squad: true,
    style: { winBase: 0.6, offense: 1.1, defense: 1.3, playmaking: 1.5, demos: 0.6, bpm: 395, avgSpeed: 1520 },
    ranks: {
      "ranked-doubles": { start: 34, perDay: 0.24 },
      "ranked-standard": { start: 38, perDay: 0.22 },
      "ranked-hoops": { start: 46, perDay: 0.03 },
      "ranked-rumble": { start: 42, perDay: 0.1 },
    },
  }),
  person({
    slug: "larry",
    name: "Lone Wolf Larry",
    platform: "steam",
    id: "demo-0005-larry",
    squad: true,
    style: { winBase: 0.51, offense: 1.2, defense: 1.6, playmaking: 0.3, demos: 0.4, bpm: 420, avgSpeed: 1560, supersonic: 17 },
    ranks: { "ranked-duels": { start: 70, perDay: 0.01 }, "ranked-doubles": { start: 62, perDay: 0 } },
  }),
  person({
    slug: "hoops",
    name: "Hoop Dreamz",
    platform: "switch",
    id: "demo-0006-hoops",
    squad: true,
    style: { winBase: 0.5, offense: 1, defense: 1, playmaking: 1.3, demos: 1.4, bpm: 370 },
    ranks: {
      "ranked-hoops": { start: 64, perDay: 0.02 },
      "ranked-rumble": { start: 58, perDay: 0 },
      "ranked-snowday": { start: 52, perDay: 0 },
      "ranked-doubles": { start: 46, perDay: 0 },
    },
  }),
  // Regulars outside the squad: they show up in search and can be added.
  person({ slug: "dolphin", name: "Demo Dolphin", platform: "epic", id: "demo-0101-dolphin", squad: false, style: { defense: 1.8 }, ranks: {} }),
  person({ slug: "turtle", name: "Turbo Turtle", platform: "steam", id: "demo-0102-turtle", squad: false, style: { demos: 2 }, ranks: {} }),
  person({ slug: "kevin", name: "Kickoff Kevin", platform: "xbox", id: "demo-0103-kevin", squad: false, style: { offense: 1.4 }, ranks: {} }),
  person({ slug: "wanda", name: "Wavedash Wanda", platform: "ps4", id: "Demo_Wanda_0104", squad: false, style: { avgSpeed: 1600 }, ranks: {} }),
  person({ slug: "fran", name: "Flip Reset Fran", platform: "epic", id: "demo-0105-fran", squad: false, style: { playmaking: 1.6 }, ranks: {} }),
];

const BY_SLUG = new Map(DEMO_PEOPLE.map((p) => [p.slug, p]));
const REGULARS = DEMO_PEOPLE.filter((p) => !p.squad);

const ADJECTIVES = ["Quiet", "Rapid", "Lucky", "Fuzzy", "Cosmic", "Sleepy", "Brave", "Mellow", "Salty", "Shiny", "Wobbly", "Crispy"];
const NOUNS = ["Falcon", "Otter", "Comet", "Pickle", "Badger", "Rocket", "Waffle", "Noodle", "Moose", "Pancake", "Gecko", "Toaster"];
const PLATFORMS: readonly Platform[] = ["epic", "steam", "ps4", "xbox", "switch"];

function filler(rng: Rng): DemoPerson {
  const name = `${ADJECTIVES[int(rng, 0, ADJECTIVES.length - 1)]}${NOUNS[int(rng, 0, NOUNS.length - 1)]}${int(rng, 1, 99)}`;
  const h = hash(name);
  return {
    slug: name.toLowerCase(),
    name,
    platform: PLATFORMS[h % PLATFORMS.length],
    id: `demo-filler-${h.toString(16)}`,
    squad: false,
    style: { ...AVERAGE, offense: 0.7 + (h % 7) / 10, defense: 0.8 + (h % 5) / 5, demos: (h % 4) / 2 },
    ranks: {},
  };
}

// ---------------------------------------------------------------------------
// Crews: who queues together, what, and how often.

type Crew = {
  id: string;
  members: readonly string[];
  playlists: readonly (readonly [PlaylistId, number])[];
  chance: number;
  games: readonly [number, number];
  /** UTC hour window for the session start (US evenings). */
  hours: readonly [number, number];
  /** Members face each other: the first on one team, the rest on the other. */
  versus?: boolean;
};

/** Multi-member crews first: they claim a player's day before solo queue does. */
const CREWS: readonly Crew[] = [
  { id: "trio", members: ["dynamo", "keeper", "cactus"], playlists: [["ranked-standard", 4], ["unranked-standard", 1]], chance: 0.08, games: [4, 7], hours: [1, 3] },
  { id: "dk", members: ["dynamo", "keeper"], playlists: [["ranked-doubles", 1]], chance: 0.1, games: [4, 7], hours: [0, 3] },
  { id: "showdown", members: ["larry", "dynamo"], playlists: [["unranked-duels", 1]], chance: 0.06, games: [3, 5], hours: [2, 4], versus: true },
  { id: "hc", members: ["hoops", "cactus"], playlists: [["ranked-hoops", 1], ["ranked-rumble", 1]], chance: 0.07, games: [3, 6], hours: [0, 4] },
  { id: "td", members: ["tilty", "dynamo"], playlists: [["ranked-doubles", 1]], chance: 0.06, games: [3, 6], hours: [2, 4] },
  { id: "dynamo", members: ["dynamo"], playlists: [["ranked-doubles", 5], ["ranked-standard", 3], ["ranked-duels", 2]], chance: 0.1, games: [3, 6], hours: [0, 5] },
  { id: "keeper", members: ["keeper"], playlists: [["ranked-doubles", 3], ["ranked-standard", 2]], chance: 0.12, games: [3, 6], hours: [0, 4] },
  { id: "tilty", members: ["tilty"], playlists: [["ranked-doubles", 7], ["ranked-duels", 3]], chance: 0.2, games: [4, 9], hours: [3, 6] },
  { id: "cactus", members: ["cactus"], playlists: [["ranked-doubles", 7], ["ranked-standard", 3]], chance: 0.32, games: [3, 6], hours: [0, 3] },
  { id: "larry", members: ["larry"], playlists: [["ranked-duels", 17], ["ranked-doubles", 3]], chance: 0.22, games: [4, 8], hours: [1, 5] },
  { id: "hoops", members: ["hoops"], playlists: [["ranked-hoops", 4], ["ranked-rumble", 3], ["ranked-snowday", 1], ["unranked-doubles", 2]], chance: 0.17, games: [3, 6], hours: [0, 4] },
];

const MAPS = [
  ["stadium_p", "DFH Stadium"],
  ["eurostadium_p", "Mannfield"],
  ["cs_p", "Champions Field"],
  ["utopiastadium_p", "Utopia Coliseum"],
  ["wasteland_s_p", "Wasteland"],
  ["beach_p", "Salty Shores"],
  ["neotokyo_standard_p", "Neo Tokyo"],
] as const;

// ---------------------------------------------------------------------------
// Games

type PlayerLine = {
  person: DemoPerson;
  rankScore: number | null;
  goals: number;
  assists: number;
  saves: number;
  shots: number;
  demos: number;
  demosTaken: number;
  score: number;
  mvp: boolean;
  rng: Rng;
};

export type DemoGame = {
  replayId: string;
  rocketLeagueId: string;
  uploader: DemoPerson;
  playedAt: number;
  playlist: PlaylistId;
  map: readonly [string, string];
  durationSeconds: number;
  overtime: boolean;
  teams: { blue: { goals: number; players: PlayerLine[] }; orange: { goals: number; players: PlayerLine[] } };
};

function rankScoreOn(p: DemoPerson, playlist: PlaylistId, day: number): number | null {
  const track = p.ranks[playlist];
  if (!track) return null;
  const wobble = Math.round(Math.sin(day * 1.7 + hash(p.slug + playlist)) * 1.2);
  return clampRank(Math.round(track.start + track.perDay * (day - RANK_ANCHOR_DAY)) + wobble);
}

function clampRank(score: number): number {
  return Math.min(88, Math.max(4, score));
}

function lineup(rng: Rng, people: DemoPerson[], size: number, regularChance: number, taken: Set<string>): DemoPerson[] {
  const team = [...people];
  while (team.length < size) {
    const regular = REGULARS[int(rng, 0, REGULARS.length - 1)];
    const pick = rng() < regularChance && !taken.has(regular.slug) ? regular : filler(rng);
    if (taken.has(pick.slug)) continue;
    taken.add(pick.slug);
    team.push(pick);
  }
  return team;
}

function teamLines(rng: Rng, people: DemoPerson[], goals: number, lobbyRank: number, playlist: PlaylistId, day: number): PlayerLine[] {
  const ranked = playlist.startsWith("ranked-");
  const lines: PlayerLine[] = people.map((person) => {
    const own = ranked ? rankScoreOn(person, playlist, day) : null;
    const prng = rngFor(`${person.slug}:${rng()}`);
    return {
      person,
      rankScore: ranked ? own ?? clampRank(lobbyRank + int(rng, -3, 3)) : null,
      goals: 0,
      assists: 0,
      saves: Math.max(0, Math.round(person.style.defense * (0.3 + prng() * 1.4))),
      shots: Math.max(0, Math.round(person.style.offense * (0.6 + prng() * 2))),
      demos: Math.max(0, Math.round(person.style.demos * (0.2 + prng() * 1.6))),
      demosTaken: int(prng, 0, 2),
      score: 0,
      mvp: false,
      rng: prng,
    };
  });
  for (let g = 0; g < goals; g++) {
    const scorer = pickWeighted(rng, lines.map((l) => [l, l.person.style.offense * (l.shots + 1)] as const));
    scorer.goals++;
    const others = lines.filter((l) => l !== scorer);
    if (others.length > 0 && rng() < 0.55) {
      pickWeighted(rng, others.map((l) => [l, l.person.style.playmaking] as const)).assists++;
    }
  }
  for (const l of lines) {
    l.shots = Math.max(l.shots, l.goals);
    l.score = 100 * l.goals + 50 * l.assists + 50 * l.saves + 20 * l.shots + 10 * l.demos + int(l.rng, 60, 200);
  }
  return lines;
}

function sessionGames(crew: Crew, day: number): DemoGame[] {
  const rng = rngFor(`${crew.id}:${day}`);
  if (rng() > crew.chance) return [];
  const members = crew.members.map((slug) => BY_SLUG.get(slug)!);
  const tilts = members.some((m) => m.tilts);
  let playlist = pickWeighted(rng, crew.playlists);
  let at = day * DAY_MS + crew.hours[0] * HOUR_MS + Math.floor(rng() * (crew.hours[1] - crew.hours[0]) * HOUR_MS);
  const count = int(rng, crew.games[0], crew.games[1]);
  const games: DemoGame[] = [];
  let lossRun = 0;

  for (let i = 0; i < count; i++) {
    if (i > 0 && rng() < 0.15) playlist = pickWeighted(rng, crew.playlists);
    const size = PLAYLISTS[playlist].teamSize;
    const taken = new Set(crew.members);
    const own = lineup(rng, crew.versus ? members.slice(0, 1) : members.slice(0, size), size, 0.3, taken);
    const opp = lineup(rng, crew.versus ? members.slice(1, 1 + size) : [], size, 0.15, taken);

    let pWin = crew.versus
      ? 0.5 + (members[0].style.winBase - members[1].style.winBase)
      : members.reduce((n, m) => n + m.style.winBase, 0) / members.length;
    if (tilts && lossRun >= 2) pWin = 0.2;
    const won = rng() < pWin;
    const overtime = rng() < 0.11;
    const high = playlist === "ranked-hoops" || playlist === "ranked-rumble" || playlist === "unranked-doubles";
    const loserGoals = int(rng, 0, high ? 3 : 2);
    const winnerGoals = overtime ? loserGoals + 1 : loserGoals + int(rng, 1, 3);
    const ownGoals = won ? winnerGoals : loserGoals;
    const oppGoals = won ? loserGoals : winnerGoals;

    const ranks = members.map((m) => rankScoreOn(m, playlist, day)).filter((r): r is number => r !== null);
    const lobbyRank = ranks.length ? Math.round(ranks.reduce((a, b) => a + b, 0) / ranks.length) : 48;
    const ownLines = teamLines(rng, own, ownGoals, lobbyRank, playlist, day);
    const oppLines = teamLines(rng, opp, oppGoals, lobbyRank, playlist, day);
    const winners = won ? ownLines : oppLines;
    winners.reduce((best, l) => (l.score > best.score ? l : best)).mvp = true;

    const blueIsOwn = rng() < 0.5;
    const duration = 305 + int(rng, 0, 45) + (overtime ? int(rng, 15, 160) : 0);
    const replayId = `demo-${day}-${crew.id}-${i + 1}`;
    games.push({
      replayId,
      rocketLeagueId: `DEMO${hash(replayId).toString(16).toUpperCase().padStart(8, "0")}`,
      uploader: members[0],
      playedAt: at,
      playlist,
      map: MAPS[int(rng, 0, MAPS.length - 1)],
      durationSeconds: duration,
      overtime,
      teams: blueIsOwn
        ? { blue: { goals: ownGoals, players: ownLines }, orange: { goals: oppGoals, players: oppLines } }
        : { blue: { goals: oppGoals, players: oppLines }, orange: { goals: ownGoals, players: ownLines } },
    });

    // Two squad mates both uploading the same game: ballchasing keeps both.
    if (members.length > 1 && rng() < 0.25) {
      games.push({ ...games[games.length - 1], replayId: `${replayId}-b`, uploader: members[1] });
    }

    lossRun = won ? 0 : lossRun + 1;
    if (tilts && lossRun >= 3 && i >= 2) break; // rage quit
    at += (duration + int(rng, 50, 120)) * 1000;
  }
  return games;
}

const dayCache = new Map<number, DemoGame[]>();

/** Every game on a UTC day, members busy with one crew skipping the others. */
export function gamesOnDay(day: number): DemoGame[] {
  const cached = dayCache.get(day);
  if (cached) return cached;
  const busy = new Set<string>();
  const games: DemoGame[] = [];
  for (const crew of CREWS) {
    if (crew.members.some((m) => busy.has(m))) continue;
    const session = sessionGames(crew, day);
    if (session.length === 0) continue;
    crew.members.forEach((m) => busy.add(m));
    games.push(...session);
  }
  if (dayCache.size > 400) dayCache.clear();
  dayCache.set(day, games);
  return games;
}

/** Games in the demo window ending at `now`, newest first. */
export function gamesUntil(now: number): DemoGame[] {
  const today = Math.floor(now / DAY_MS);
  const games: DemoGame[] = [];
  for (let day = today - DEMO_WINDOW_DAYS; day <= today; day++) games.push(...gamesOnDay(day));
  return games.filter((g) => g.playedAt <= now).sort((a, b) => b.playedAt - a.playedAt || a.replayId.localeCompare(b.replayId));
}

export function findGame(replayId: string, now: number): DemoGame | null {
  const day = Number(/^demo-(\d+)-/.exec(replayId)?.[1]);
  if (!Number.isFinite(day)) return null;
  return gamesOnDay(day).find((g) => g.replayId === replayId && g.playedAt <= now) ?? null;
}

// ---------------------------------------------------------------------------
// ballchasing JSON

function rankJson(score: number | null) {
  if (score === null) return undefined;
  const tier = Math.min(22, Math.floor(score / 4));
  const division = tier === 22 ? undefined : (score % 4) + 1;
  const name = RANK_TIERS[tier].name;
  return { id: name.toLowerCase().replace(/ /g, "-"), tier, division, name: division ? `${name} Division ${division}` : name };
}

function summaryPlayer(l: PlayerLine) {
  return {
    name: l.person.name,
    id: { platform: l.person.platform, id: l.person.id },
    score: l.score,
    ...(l.mvp ? { mvp: true } : {}),
    ...(l.rankScore !== null ? { rank: rankJson(l.rankScore) } : {}),
  };
}

function header(g: DemoGame) {
  return {
    id: g.replayId,
    link: `https://ballchasing.com/api/replays/${g.replayId}`,
    rocket_league_id: g.rocketLeagueId,
    replay_title: `${PLAYLISTS[g.playlist].label} (demo)`,
    map_code: g.map[0],
    map_name: g.map[1],
    playlist_id: g.playlist,
    playlist_name: PLAYLISTS[g.playlist].label,
    duration: g.durationSeconds,
    overtime: g.overtime,
    season: SEASON,
    season_type: "free2play",
    date: new Date(g.playedAt).toISOString(),
    date_has_tz: true,
    visibility: "public",
    created: new Date(g.playedAt + (g.durationSeconds + 60) * 1000).toISOString(),
    uploader: { steam_id: "0", name: g.uploader.name },
  };
}

export function summaryJson(g: DemoGame) {
  return {
    ...header(g),
    blue: { name: "Blue", goals: g.teams.blue.goals, players: g.teams.blue.players.map(summaryPlayer) },
    orange: { name: "Orange", goals: g.teams.orange.goals, players: g.teams.orange.players.map(summaryPlayer) },
  };
}

function statsJson(l: PlayerLine) {
  const s = l.person.style;
  const r = rngFor(`${l.person.slug}:${l.score}:${l.goals}:${l.saves}`);
  const defensive = jitter(r, s.defensiveThird, 0.15);
  const offensive = jitter(r, s.offensiveThird, 0.2);
  return {
    core: {
      score: l.score,
      goals: l.goals,
      assists: l.assists,
      saves: l.saves,
      shots: l.shots,
      mvp: l.mvp,
      shooting_percentage: l.shots ? (100 * l.goals) / l.shots : 0,
    },
    boost: {
      bpm: jitter(r, s.bpm),
      avg_amount: jitter(r, 46),
      amount_collected: jitter(r, s.bpm * 6.2),
      amount_stolen: jitter(r, s.bpm * 1.3),
      percent_zero_boost: jitter(r, s.zeroBoost, 0.3),
      percent_full_boost: jitter(r, 11, 0.3),
      amount_overfill: jitter(r, 650, 0.3),
    },
    movement: {
      avg_speed: jitter(r, s.avgSpeed, 0.06),
      total_distance: jitter(r, s.avgSpeed * 340, 0.08),
      percent_supersonic_speed: jitter(r, s.supersonic, 0.2),
      percent_ground: jitter(r, 58, 0.08),
      percent_low_air: jitter(r, 38, 0.1),
      percent_high_air: jitter(r, 4, 0.4),
      count_powerslide: Math.round(jitter(r, 85, 0.3)),
    },
    positioning: {
      avg_distance_to_ball: jitter(r, 2800, 0.1),
      percent_defensive_third: defensive,
      percent_neutral_third: Math.max(5, 100 - defensive - offensive),
      percent_offensive_third: offensive,
      percent_behind_ball: jitter(r, s.behindBall, 0.08),
      percent_most_back: jitter(r, 45, 0.2),
      percent_most_forward: jitter(r, 45, 0.2),
      percent_closest_to_ball: jitter(r, 45, 0.2),
    },
    demo: { inflicted: l.demos, taken: l.demosTaken },
  };
}

export function detailJson(g: DemoGame) {
  const team = (color: "blue" | "orange") => {
    const t = g.teams[color];
    return {
      color,
      name: color === "blue" ? "Blue" : "Orange",
      players: t.players.map((l) => ({ ...summaryPlayer(l), stats: statsJson(l) })),
      stats: { core: { goals: t.goals, score: t.players.reduce((n, l) => n + l.score, 0) } },
    };
  };
  return { ...header(g), status: "ok", team_size: PLAYLISTS[g.playlist].teamSize, blue: team("blue"), orange: team("orange") };
}
