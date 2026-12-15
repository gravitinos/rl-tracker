import { z } from "zod";
import { ServiceError, type ServiceErrorKind } from "./service";

const STATUS: Record<ServiceErrorKind, number> = {
  "invalid-input": 400,
  "not-found": 404,
  "rate-limited": 429,
  upstream: 502,
};

/** Maps any thrown error to a JSON response without leaking internals. */
export function errorResponse(error: unknown): Response {
  if (error instanceof z.ZodError) {
    return Response.json({ error: "Invalid request", issues: z.flattenError(error).fieldErrors }, { status: 400 });
  }
  if (error instanceof ServiceError) {
    return Response.json({ error: error.message, kind: error.kind }, { status: STATUS[error.kind] });
  }
  console.error("Unhandled API error", error instanceof Error ? error.name : typeof error);
  return Response.json({ error: "Something went wrong" }, { status: 500 });
}

/** Dynamic segments may arrive percent-encoded (`steam%3A123`). */
export async function keyParam(params: Promise<{ key: string }>): Promise<string> {
  const { key } = await params;
  try {
    return decodeURIComponent(key);
  } catch {
    return key;
  }
}
