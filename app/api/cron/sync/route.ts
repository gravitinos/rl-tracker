import { timingSafeEqual } from "node:crypto";
import { errorResponse } from "@/lib/server/http";
import { syncSquad } from "@/lib/server/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Scheduled sync, called by the Kody job with `Authorization: Bearer $CRON_SECRET`. */
async function handle(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
  if (!authorized(request.headers.get("authorization"), `Bearer ${secret}`)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const result = await syncSquad({ force: true, budgetMs: 270_000 });
    return Response.json({ ok: result.totals.errors === 0, ...result });
  } catch (error) {
    return errorResponse(error);
  }
}

function authorized(header: string | null, expected: string): boolean {
  const a = Buffer.from(header ?? "");
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export { handle as GET, handle as POST };
