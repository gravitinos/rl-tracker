import { errorResponse } from "@/lib/server/http";
import { syncSquad } from "@/lib/server/service";

export const runtime = "nodejs";
export const maxDuration = 300;

/** "Sync squad": every member, each respecting its cooldown. */
export async function POST() {
  try {
    return Response.json(await syncSquad());
  } catch (error) {
    return errorResponse(error);
  }
}
