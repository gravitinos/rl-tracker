/**
 * HTTP client for https://ballchasing.com/api. Returns raw JSON (`unknown`);
 * parse.ts turns it into domain types. The API key goes in the Authorization
 * header only and never appears in errors, logs or return values.
 */

export const BALLCHASING_ORIGIN = "https://ballchasing.com";
const API_BASE = `${BALLCHASING_ORIGIN}/api`;

export type BallchasingErrorKind =
  | "unauthorized"
  | "not-found"
  | "rate-limited"
  | "server"
  | "network"
  | "bad-request";

export class BallchasingError extends Error {
  constructor(
    readonly kind: BallchasingErrorKind,
    message: string,
    readonly status: number | null = null,
    /** Seconds ballchasing asked us to wait, for "rate-limited". */
    readonly retryAfterSeconds: number | null = null,
  ) {
    super(message);
    this.name = "BallchasingError";
  }
}

/**
 * Serializes requests with a minimum spacing. ballchasing allows 2 calls per
 * second on a free account; one shared limiter per server instance keeps every
 * caller (sync, search, match page) under it together.
 */
export class RequestLimiter {
  private gate: Promise<void> = Promise.resolve();
  private nextSlotAt = 0;

  constructor(
    private readonly spacingMs: number,
    private readonly sleep: (ms: number) => Promise<void> = defaultSleep,
    private readonly now: () => number = Date.now,
  ) {}

  take(): Promise<void> {
    const slot = this.gate.then(async () => {
      const wait = this.nextSlotAt - this.now();
      if (wait > 0) await this.sleep(wait);
      this.nextSlotAt = this.now() + this.spacingMs;
    });
    this.gate = slot.catch(() => undefined);
    return slot;
  }
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const sharedLimiter = new RequestLimiter(550);

export type BallchasingClientOptions = {
  apiKey: string;
  fetch?: typeof fetch;
  limiter?: RequestLimiter;
  sleep?: (ms: number) => Promise<void>;
  /** Attempts per request, the first included. */
  maxAttempts?: number;
  /** A 429 asking for a longer wait than this fails fast instead of sleeping. */
  maxRetryWaitSeconds?: number;
  /** Replay details one player sync may fetch; the free tier allows 1000 an hour. */
  detailBudget?: number;
};

export type ReplayListQuery = {
  playerId?: string;
  playerName?: string;
  /** RFC 3339; games played at or after it. */
  playedAfter?: string;
  /** Replays to collect across pages. */
  limit: number;
};

const PAGE_MAX = 200;

export class BallchasingClient {
  private readonly fetchImpl: typeof fetch;
  private readonly limiter: RequestLimiter;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly maxAttempts: number;
  private readonly maxRetryWaitSeconds: number;
  readonly detailBudget: number;

  constructor(private readonly options: BallchasingClientOptions) {
    this.fetchImpl = options.fetch ?? fetch;
    this.limiter = options.limiter ?? sharedLimiter;
    this.sleep = options.sleep ?? defaultSleep;
    this.maxAttempts = options.maxAttempts ?? 3;
    this.maxRetryWaitSeconds = options.maxRetryWaitSeconds ?? 10;
    this.detailBudget = options.detailBudget ?? 40;
  }

  /** Replay summaries, newest game first, following `next` until `limit` items. */
  async listReplays(query: ReplayListQuery): Promise<unknown[]> {
    const params = new URLSearchParams();
    if (query.playerId) params.append("player-id", query.playerId);
    if (query.playerName) params.append("player-name", query.playerName);
    if (query.playedAfter) params.append("replay-date-after", query.playedAfter);
    params.set("count", String(Math.min(PAGE_MAX, Math.max(1, query.limit))));
    params.set("sort-by", "replay-date");
    params.set("sort-dir", "desc");

    const items: unknown[] = [];
    let url: string | null = `${API_BASE}/replays?${params}`;
    while (url && items.length < query.limit) {
      const page = await this.getJson(url);
      const list = isRecord(page) && Array.isArray(page.list) ? page.list : [];
      items.push(...list);
      const next: unknown = isRecord(page) ? page.next : undefined;
      url = list.length > 0 && typeof next === "string" ? sameOriginOrNull(next) : null;
    }
    return items.slice(0, query.limit);
  }

  getReplay(id: string): Promise<unknown> {
    return this.getJson(`${API_BASE}/replays/${encodeURIComponent(id)}`);
  }

  private async getJson(url: string): Promise<unknown> {
    for (let attempt = 1; ; attempt++) {
      await this.limiter.take();
      let response: Response;
      try {
        response = await this.fetchImpl(url, {
          headers: { Authorization: this.options.apiKey, Accept: "application/json" },
          cache: "no-store",
        });
      } catch {
        if (attempt < this.maxAttempts) {
          await this.sleep(backoffMs(attempt));
          continue;
        }
        throw new BallchasingError("network", "Could not reach ballchasing.com.");
      }

      if (response.ok) return response.json();

      const status = response.status;
      if (status === 401 || status === 403) {
        throw new BallchasingError("unauthorized", "ballchasing.com rejected the API key.", status);
      }
      if (status === 404) throw new BallchasingError("not-found", "Not found on ballchasing.com.", status);
      if (status === 429) {
        const retryAfter = parseRetryAfter(response.headers.get("retry-after"));
        if (attempt < this.maxAttempts && retryAfter <= this.maxRetryWaitSeconds) {
          await this.sleep(retryAfter * 1000);
          continue;
        }
        throw new BallchasingError(
          "rate-limited",
          `ballchasing.com rate limit reached; retry in ${retryAfter}s.`,
          status,
          retryAfter,
        );
      }
      if (status >= 500) {
        if (attempt < this.maxAttempts) {
          await this.sleep(backoffMs(attempt));
          continue;
        }
        throw new BallchasingError("server", `ballchasing.com answered ${status}.`, status);
      }
      throw new BallchasingError("bad-request", `ballchasing.com answered ${status}.`, status);
    }
  }
}

function backoffMs(attempt: number): number {
  return 1000 * 2 ** (attempt - 1);
}

function parseRetryAfter(header: string | null): number {
  const seconds = Number(header);
  return Number.isFinite(seconds) && seconds >= 0 ? Math.ceil(seconds) : 2;
}

/** The Authorization header must only ever go to ballchasing itself. */
function sameOriginOrNull(next: string): string | null {
  try {
    return new URL(next).origin === BALLCHASING_ORIGIN ? next : null;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
