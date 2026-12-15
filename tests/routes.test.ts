import { afterEach, describe, expect, it } from "vitest";
import { GET as cron } from "@/app/api/cron/sync/route";
import { GET as health } from "@/app/api/health/route";

const request = (auth?: string) =>
  new Request("http://localhost/api/cron/sync", auth ? { headers: { authorization: auth } } : {});

afterEach(() => {
  process.env.CRON_SECRET = "";
});

describe("api routes", () => {
  it("reports demo mode on the memory store without leaking secrets", async () => {
    const res = await health();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ ok: true, mode: "demo", db: "memory" });
    expect(Object.keys(body).sort()).toEqual(["db", "mode", "ok", "time"]);
  });

  it("cron answers 503 when CRON_SECRET is unset", async () => {
    expect((await cron(request("Bearer anything"))).status).toBe(503);
  });

  it("cron rejects a missing or wrong bearer token", async () => {
    process.env.CRON_SECRET = "s3cret";
    expect((await cron(request())).status).toBe(401);
    expect((await cron(request("Bearer nope"))).status).toBe(401);
    expect((await cron(request("s3cret"))).status).toBe(401);
  });

  it("cron syncs the squad with the right token", async () => {
    process.env.CRON_SECRET = "s3cret";
    const res = await cron(request("Bearer s3cret"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.totals.players).toBe(6);
  });
});
