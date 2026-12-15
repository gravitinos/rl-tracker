import type { SyncResult } from "./sync";

/** 200 with the outcome, 429 + Retry-After inside the cooldown, 404 outside the squad. */
export function syncResponse(result: SyncResult): Response {
  switch (result.status) {
    case "synced":
      return Response.json(result);
    case "cooldown":
      return Response.json(result, { status: 429, headers: { "Retry-After": String(result.retryInSeconds) } });
    case "not-in-squad":
      return Response.json(result, { status: 404 });
  }
}
