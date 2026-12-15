import { describe, expect, it } from "vitest";
import { BallchasingClient, BallchasingError, RequestLimiter } from "@/lib/server/ballchasing/client";

type Call = { url: string; auth: string | null };

function fakeFetch(responses: Array<() => Response>) {
  const calls: Call[] = [];
  const impl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    calls.push({ url: String(input), auth: headers.get("authorization") });
    const next = responses.shift();
    if (!next) throw new Error("unexpected request");
    return next();
  }) as typeof fetch;
  return { impl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
}

function client(fetchImpl: typeof fetch, sleeps: number[] = []) {
  const sleep = async (ms: number) => {
    sleeps.push(ms);
  };
  return new BallchasingClient({
    apiKey: "secret-key",
    fetch: fetchImpl,
    sleep,
    limiter: new RequestLimiter(0, sleep),
  });
}

describe("BallchasingClient", () => {
  it("sends the raw API key as the Authorization header and the list filters", async () => {
    const { impl, calls } = fakeFetch([json({ list: [{ id: "a" }] })]);
    const items = await client(impl).listReplays({
      playerId: "steam:123",
      playedAfter: "2026-12-01T00:00:00Z",
      limit: 50,
    });
    expect(items).toEqual([{ id: "a" }]);
    expect(calls[0].auth).toBe("secret-key");
    const url = new URL(calls[0].url);
    expect(url.origin + url.pathname).toBe("https://ballchasing.com/api/replays");
    expect(url.searchParams.get("player-id")).toBe("steam:123");
    expect(url.searchParams.get("replay-date-after")).toBe("2026-12-01T00:00:00Z");
    expect(url.searchParams.get("count")).toBe("50");
    expect(url.searchParams.get("sort-by")).toBe("replay-date");
    expect(url.searchParams.get("sort-dir")).toBe("desc");
  });

  it("follows the next URL until the limit", async () => {
    const next = "https://ballchasing.com/api/replays?after=abc&count=200";
    const { impl, calls } = fakeFetch([
      json({ list: [{ id: "1" }, { id: "2" }], next }),
      json({ list: [{ id: "3" }, { id: "4" }], next: next + "x" }),
    ]);
    const items = await client(impl).listReplays({ playerName: "kaiser", limit: 3 });
    expect(items).toEqual([{ id: "1" }, { id: "2" }, { id: "3" }]);
    expect(calls.map((c) => c.url)[1]).toBe(next);
    expect(calls[1].auth).toBe("secret-key");
  });

  it("never sends the key to a next URL on another host", async () => {
    const { impl, calls } = fakeFetch([json({ list: [{ id: "1" }], next: "https://evil.example/api/replays" })]);
    const items = await client(impl).listReplays({ playerName: "x", limit: 10 });
    expect(items).toHaveLength(1);
    expect(calls).toHaveLength(1);
  });

  it("retries a 429 after the Retry-After seconds", async () => {
    const sleeps: number[] = [];
    const { impl, calls } = fakeFetch([
      json({ error: "slow down" }, 429, { "retry-after": "3" }),
      json({ id: "r1", status: "ok" }),
    ]);
    const replay = await client(impl, sleeps).getReplay("r1");
    expect(replay).toEqual({ id: "r1", status: "ok" });
    expect(calls).toHaveLength(2);
    expect(sleeps).toContain(3000);
  });

  it("fails fast with a rate-limited error when Retry-After is long", async () => {
    const { impl, calls } = fakeFetch([json({ error: "quota" }, 429, { "retry-after": "1800" })]);
    const error = await client(impl).getReplay("r1").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(BallchasingError);
    expect((error as BallchasingError).kind).toBe("rate-limited");
    expect((error as BallchasingError).retryAfterSeconds).toBe(1800);
    expect(calls).toHaveLength(1);
  });

  it("retries 5xx with backoff and then succeeds", async () => {
    const { impl, calls } = fakeFetch([json({}, 502), json({}, 503), json({ id: "ok" })]);
    expect(await client(impl).getReplay("r")).toEqual({ id: "ok" });
    expect(calls).toHaveLength(3);
  });

  it("surfaces 401 as an unauthorized error without the key in the message", async () => {
    const { impl } = fakeFetch([json({ error: "bad key" }, 401)]);
    const error = await client(impl).getReplay("r").catch((e: unknown) => e);
    expect((error as BallchasingError).kind).toBe("unauthorized");
    expect(String((error as Error).message)).not.toContain("secret-key");
  });

  it("surfaces 404 as not-found", async () => {
    const { impl } = fakeFetch([json({ error: "nope" }, 404)]);
    const error = await client(impl).getReplay("missing").catch((e: unknown) => e);
    expect((error as BallchasingError).kind).toBe("not-found");
  });

  it("spaces requests through the shared limiter", async () => {
    let clock = 0;
    const waits: number[] = [];
    const limiter = new RequestLimiter(
      550,
      async (ms) => {
        waits.push(ms);
        clock += ms;
      },
      () => clock,
    );
    await Promise.all([limiter.take(), limiter.take(), limiter.take()]);
    expect(waits).toEqual([550, 550]);
  });
});
