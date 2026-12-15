import { z } from "zod";
import { errorResponse } from "@/lib/server/http";
import { addToSquad } from "@/lib/server/service";

export const runtime = "nodejs";
export const maxDuration = 60;

const Body = z.object({ key: z.string().min(3).max(128), name: z.string().trim().min(1).max(64) });

/** Adds a searched player to the squad and runs a quick first sync. */
export async function POST(request: Request) {
  try {
    const { key, name } = Body.parse(await request.json().catch(() => ({})));
    return Response.json(await addToSquad(key, name), { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
