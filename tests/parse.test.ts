import { describe, expect, it } from "vitest";
import { toPlayerKey } from "@/lib/domain";
import {
  matchFromDetail,
  matchFromListing,
  parseReplayDetail,
  parseReplayList,
} from "@/lib/server/ballchasing/parse";
import { KAI, MOSS, replayDetail, summary } from "./fixtures/ballchasing";

const kai = toPlayerKey("steam", KAI.id);
const moss = toPlayerKey("epic", MOSS.id);

describe("parseReplayList", () => {
  it("normalizes a summary into a listing", () => {
    const [listing] = parseReplayList([summary()]);
    expect(listing.replayId).toBe("11111111-1111-4111-8111-111111111111");
    expect(listing.matchKey).toBe("AAAA0000BBBB1111");
    expect(listing.playedAt).toBe("2026-12-15T03:05:00.000Z");
    expect(listing.playlist).toBe("ranked-doubles");
    expect(listing.season).toBe("f21");
    expect(listing.overtime).toBe(true);
    expect(listing.teams.blue.goals).toBe(3);
    expect(listing.teams.orange.players.map((p) => p.key)).toEqual(["ps4:RivalOne", "xbox:2535400000000002"]);
  });

  it("skips untracked playlists and malformed items", () => {
    const listings = parseReplayList([
      summary({ playlist_id: "rocketlabs" }),
      { id: "no-date", playlist_id: "ranked-duels" },
      "garbage",
      summary({ id: "keep" }),
    ]);
    expect(listings.map((l) => l.replayId)).toEqual(["keep"]);
  });

  it("drops players without a known platform id", () => {
    const raw = summary();
    raw.orange.players.push({ name: "Bot", id: { platform: "", id: "" }, score: 10, rank: { id: "", tier: 0, division: 0 } });
    const [listing] = parseReplayList([raw]);
    expect(listing.teams.orange.players).toHaveLength(2);
  });

  it("only keeps ranks in ranked playlists", () => {
    const [casual] = parseReplayList([summary({ playlist_id: "unranked-doubles" })]);
    expect(matchFromListing(casual, kai)?.rank).toBeNull();
  });
});

describe("matchFromListing", () => {
  it("builds the player's view with result, team score and squad overlap", () => {
    const [listing] = parseReplayList([summary()]);
    const match = matchFromListing(listing, moss)!;
    expect(match.result).toBe("win");
    expect(match.team).toBe("blue");
    expect(match.teamGoals).toBe(3);
    expect(match.opponentGoals).toBe(2);
    expect(match.teamScore).toBe(900);
    expect(match.teamSize).toBe(2);
    expect(match.rank).toEqual({ tier: 16, division: 4 });
    expect(match.statsSource).toBe("list");
    expect(match.core.score).toBe(288);
    expect(match.deep).toBeNull();
    expect(match.teammates).toEqual([kai]);
    expect(match.opponents).toEqual(["ps4:RivalOne", "xbox:2535400000000002"]);
  });

  it("matches the player key case-insensitively", () => {
    const [listing] = parseReplayList([summary()]);
    const match = matchFromListing(listing, toPlayerKey("ps4", "rivalone"));
    expect(match?.result).toBe("loss");
  });

  it("returns null when the player is not in the game", () => {
    const [listing] = parseReplayList([summary()]);
    expect(matchFromListing(listing, toPlayerKey("steam", "nobody"))).toBeNull();
  });
});

describe("parseReplayDetail", () => {
  it("parses a processed replay into a MatchDetail", () => {
    const parsed = parseReplayDetail(replayDetail());
    expect(parsed.status).toBe("ok");
    if (parsed.status !== "ok") return;
    const { detail } = parsed;
    expect(detail.ballchasingUrl).toBe("https://ballchasing.com/replay/11111111-1111-4111-8111-111111111111");
    expect(detail.mapName).toBe("DFH Stadium");
    const kaiRow = detail.teams.blue.players[0];
    expect(kaiRow.core).toEqual({ score: 612, goals: 2, assists: 1, saves: 3, shots: 4, mvp: true });
    expect(kaiRow.deep?.boost.bpm).toBe(410);
    expect(kaiRow.deep?.movement.percentSupersonic).toBe(17.2);
    expect(kaiRow.deep?.positioning.percentBehindBall).toBe(76);
    expect(kaiRow.deep?.demo).toEqual({ inflicted: 2, taken: 1 });
  });

  it("reports pending and failed replays without a detail", () => {
    expect(parseReplayDetail({ id: "x", status: "pending" })).toEqual({ status: "pending" });
    expect(parseReplayDetail({ id: "x", status: "failed" })).toEqual({ status: "unusable" });
  });

  it("yields a detail-sourced player match with real counters", () => {
    const parsed = parseReplayDetail(replayDetail());
    if (parsed.status !== "ok") throw new Error("expected ok");
    const match = matchFromDetail(parsed.detail, kai)!;
    expect(match.statsSource).toBe("detail");
    expect(match.core.goals).toBe(2);
    expect(match.core.saves).toBe(3);
    expect(match.teamScore).toBe(900);
    expect(match.result).toBe("win");
    expect(match.deep).not.toBeNull();
  });
});
