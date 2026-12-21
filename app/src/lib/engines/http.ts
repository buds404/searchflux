import { EngineError } from "./types";

export type RetryOptions = {
  attempts?: number;
  baseMs?: number;
  maxMs?: number;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
};

const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Retry with exponential backoff and full jitter. A Retry-After from the
 * provider wins over the computed delay. Errors that are not retryable
 * (bad key, bad request) fail at once.
 */
export async function withBackoff<T>(fn: () => Promise<T>, opts: RetryOptions = {}): Promise<T> {
  const attempts = opts.attempts ?? 5;
  const baseMs = opts.baseMs ?? 2_000;
  const maxMs = opts.maxMs ?? 60_000;
  const sleep = opts.sleep ?? defaultSleep;
  const random = opts.random ?? Math.random;

  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (!(err instanceof EngineError) || !err.retryable || i === attempts - 1) throw err;
      const exp = Math.min(maxMs, baseMs * 2 ** i);
      const delay = err.retryAfterMs != null ? Math.min(maxMs, err.retryAfterMs) : Math.round(random() * exp);
      await sleep(delay);
    }
  }
  throw lastError;
}

export function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const secs = Number(value);
  if (Number.isFinite(secs)) return Math.max(0, secs * 1000);
  const at = Date.parse(value);
  return Number.isNaN(at) ? undefined : Math.max(0, at - Date.now());
}

/** POST/GET JSON with a timeout. Maps HTTP failures to EngineError without leaking keys. */
export async function requestJson(
  url: string,
  init: RequestInit & { timeoutMs?: number; provider: string },
): Promise<unknown> {
  const { timeoutMs = 90_000, provider, ...rest } = init;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const signal = rest.signal ? AbortSignal.any([rest.signal, ctrl.signal]) : ctrl.signal;
  let res: Response;
  try {
    res = await fetch(url, { ...rest, signal, cache: "no-store" });
  } catch (err) {
    const aborted = err instanceof Error && err.name === "AbortError";
    throw new EngineError(`${provider}: ${aborted ? "timed out" : "network error"}`, true);
  } finally {
    clearTimeout(timer);
  }
  if (res.ok) return res.json();

  const retryAfterMs = parseRetryAfter(res.headers.get("retry-after"));
  if (res.status === 429) throw new EngineError(`${provider}: rate limited`, true, true, retryAfterMs);
  if (res.status >= 500) throw new EngineError(`${provider}: server error ${res.status}`, true, false, retryAfterMs);
  if (res.status === 401 || res.status === 403) throw new EngineError(`${provider}: key rejected (${res.status})`, false);
  throw new EngineError(`${provider}: request failed (${res.status})`, false);
}
