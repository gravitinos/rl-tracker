import { errorResponse, keyParam } from "@/lib/server/http";
import { syncPlayer } from "@/lib/server/service";
import { syncResponse } from "@/lib/server/sync-response";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(_request: Request, { params }: { params: Promise<{ key: string }> }) {
  try {
    return syncResponse(await syncPlayer(await keyParam(params)));
  } catch (error) {
    return errorResponse(error);
  }
}
