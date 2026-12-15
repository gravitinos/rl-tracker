import { errorResponse, keyParam } from "@/lib/server/http";
import { removeFromSquad } from "@/lib/server/service";

export const runtime = "nodejs";

export async function DELETE(_request: Request, { params }: { params: Promise<{ key: string }> }) {
  try {
    const result = await removeFromSquad(await keyParam(params));
    return Response.json(result, { status: result.removed ? 200 : 404 });
  } catch (error) {
    return errorResponse(error);
  }
}
