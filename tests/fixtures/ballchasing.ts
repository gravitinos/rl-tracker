/** Small ballchasing responses modeled on the OpenAPI examples. */

export const KAI = { platform: "steam", id: "76561198000000001" };
export const MOSS = { platform: "epic", id: "a1b2c3d4e5f60718293a4b5c6d7e8f90" };

export function summary(overrides: Record<string, unknown> = {}) {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    link: "https://ballchasing.com/api/replays/11111111-1111-4111-8111-111111111111",
    rocket_league_id: "AAAA0000BBBB1111",
    replay_title: "2026-12-14.21.05 Kai Ranked Doubles Win",
    map_code: "stadium_p",
    map_name: "DFH Stadium",
    playlist_id: "ranked-doubles",
    playlist_name: "Ranked Doubles",
    duration: 362,
    overtime: true,
    overtime_seconds: 62,
    season: 21,
    season_type: "free2play",
    date: "2026-12-14T21:05:00-06:00",
    date_has_tz: true,
    visibility: "public",
    created: "2026-12-14T21:12:00-06:00",
    uploader: { steam_id: "76561198000000001", name: "Kai" },
    blue: {
      name: "Blue",
      goals: 3,
      players: [
        {
          start_time: 0,
          end_time: 362,
          name: "Kai",
          id: KAI,
          mvp: true,
          score: 612,
          rank: { id: "champion-2", tier: 17, division: 3, name: "Champion II Division 3" },
        },
        {
          start_time: 0,
          end_time: 362,
          name: "Moss",
          id: MOSS,
          score: 288,
          rank: { id: "champion-1", tier: 16, division: 4, name: "Champion I Division 4" },
        },
      ],
    },
    orange: {
      name: "Orange",
      goals: 2,
      players: [
        {
          name: "Rival One",
          id: { platform: "ps4", id: "RivalOne" },
          score: 401,
          rank: { id: "champion-2", tier: 17, division: 1 },
        },
        {
          name: "Rival Two",
          id: { platform: "xbox", id: "2535400000000002" },
          score: 350,
          rank: { id: "champion-1", tier: 16, division: 2 },
        },
      ],
    },
    ...overrides,
  };
}

function playerStats(core: Record<string, number | boolean>) {
  return {
    core: { shooting_percentage: 50, ...core },
    boost: {
      bpm: 410,
      avg_amount: 48.5,
      amount_collected: 2600,
      amount_stolen: 540,
      percent_zero_boost: 9.5,
      percent_full_boost: 12.1,
      amount_overfill: 700,
    },
    movement: {
      avg_speed: 1580,
      total_distance: 590000,
      percent_supersonic_speed: 17.2,
      percent_ground: 58,
      percent_low_air: 39,
      percent_high_air: 3,
      count_powerslide: 96,
    },
    positioning: {
      avg_distance_to_ball: 2800,
      percent_defensive_third: 45,
      percent_neutral_third: 32,
      percent_offensive_third: 23,
      percent_behind_ball: 76,
      percent_most_back: 48,
      percent_most_forward: 52,
      percent_closest_to_ball: 51,
    },
    demo: { inflicted: 2, taken: 1 },
  };
}

export function replayDetail(overrides: Record<string, unknown> = {}) {
  const base = summary();
  return {
    ...base,
    status: "ok",
    team_size: 2,
    blue: {
      color: "blue",
      players: [
        {
          ...base.blue.players[0],
          stats: playerStats({ score: 612, goals: 2, assists: 1, saves: 3, shots: 4, mvp: true }),
        },
        { ...base.blue.players[1], stats: playerStats({ score: 288, goals: 1, assists: 1, saves: 1, shots: 2 }) },
      ],
      stats: { core: { goals: 3, score: 900 } },
    },
    orange: {
      color: "orange",
      players: [
        { ...base.orange.players[0], stats: playerStats({ score: 401, goals: 2, assists: 0, saves: 2, shots: 5 }) },
        { ...base.orange.players[1], stats: playerStats({ score: 350, goals: 0, assists: 2, saves: 1, shots: 3 }) },
      ],
      stats: { core: { goals: 2, score: 751 } },
    },
    ...overrides,
  };
}
