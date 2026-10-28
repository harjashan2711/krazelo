// When a failed model is worth one more try before the next model is asked. One retry at most, and
// only for failures that usually pass: a busy service (503), a short rate limit (429), or an answer
// the provider could not validate. A spent daily allowance, a bad key and a timeout are not retried.

import type { FailureKind } from "./errors";
import type { RateLimitInfo } from "./rate-limit-info";

/** The longest a section will wait for a model to be ready again. Longer than this, ask the next model. */
export const MAX_RETRY_WAIT_MS = 8_000;
/** Without a Retry-After from the provider. */
const DEFAULT_WAIT_MS = 1_500;
const JITTER_MS = 400;
/** A section that has already spent this long does not wait again; the person is watching. */
export const RETRY_BUDGET_MS = 25_000;

export interface RetryPlan {
  waitMs: number;
  /** Ask the model to think less on this try. Only some providers have the setting. */
  lowReasoning: boolean;
}

export function retryPlan({
  kind,
  status,
  info,
  elapsedMs,
  random = Math.random,
}: {
  kind: FailureKind;
  status?: number;
  info: RateLimitInfo;
  elapsedMs: number;
  random?: () => number;
}): RetryPlan | null {
  if (elapsedMs > RETRY_BUDGET_MS) return null;

  // The answer did not fit the shape asked for. Another sampling usually does, and a shorter think
  // leaves room in the output for the answer itself.
  if (kind === "invalid-output") return { waitMs: 0, lowReasoning: true };

  if ((status === 503 || status === 429) && (kind === "overloaded" || kind === "burst")) {
    const base = info.retryAfterMs ?? DEFAULT_WAIT_MS;
    if (base > MAX_RETRY_WAIT_MS) return null;
    return { waitMs: base + Math.round(random() * JITTER_MS), lowReasoning: false };
  }
  return null;
}

/** Wait, but stop at once when the signal fires (the person left, or another model already wrote the section). */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (ms <= 0 || signal?.aborted) return resolve();
    const done = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener("abort", done, { once: true });
  });
}

/**
 * Whether the slow-start timer may bring in the next model as a second runner. A writing section is not
 * raced against the lightest model while a better one is still working: the lightest only takes over
 * once the others have failed.
 */
export function hedgeAllowed({ role, nextIsLight, active }: { role: "writer" | "fast"; nextIsLight: boolean; active: number }): boolean {
  return !(role === "writer" && nextIsLight && active > 0);
}
