import type { NextRequest } from "next/server";
import { z } from "zod";
import { PLATFORMS, type Platform } from "@/lib/domain";
import { errorResponse } from "@/lib/server/http";
import { searchPlayers } from "@/lib/server/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Query = z.object({
  q: z.string().trim().min(2).max(64),
  platform: z
    .enum(Object.keys(PLATFORMS) as [Platform, ...Platform[]])
    .optional()
    .or(z.literal("").transform(() => undefined)),
});

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const { q, platform } = Query.parse({ q: params.get("q") ?? "", platform: params.get("platform") ?? undefined });
    return Response.json(await searchPlayers({ name: q, platform }));
  } catch (error) {
    return errorResponse(error);
  }
}
