import { describe, expect, it } from "vitest";
import { durationMs, infoFields, rateLimitInfo } from "@/lib/server/rate-limit-info";
import { hedgeAllowed, MAX_RETRY_WAIT_MS, RETRY_BUDGET_MS, retryPlan } from "@/lib/server/retry";

const none = () => 0;
const base = { elapsedMs: 1000, random: none };

describe("retryPlan", () => {
  it("retries an answer that failed validation at once, with less reasoning", () => {
    expect(retryPlan({ ...base, kind: "invalid-output", status: 400, info: {} })).toEqual({ waitMs: 0, lowReasoning: true });
  });

  it("waits for Retry-After on a 429 or a 503, plus a little jitter", () => {
    expect(retryPlan({ ...base, kind: "burst", status: 429, info: { retryAfterMs: 3000 } })).toEqual({ waitMs: 3000, lowReasoning: false });
    expect(retryPlan({ ...base, kind: "overloaded", status: 503, info: { retryAfterMs: 2000 }, random: () => 1 })?.waitMs).toBe(2400);
  });

  it("uses a short wait when the provider gave none", () => {
    expect(retryPlan({ ...base, kind: "overloaded", status: 503, info: {} })?.waitMs).toBe(1500);
  });

  it("gives up on waiting when the provider asks for longer than a short wait", () => {
    expect(retryPlan({ ...base, kind: "burst", status: 429, info: { retryAfterMs: MAX_RETRY_WAIT_MS + 1 } })).toBeNull();
    expect(retryPlan({ ...base, kind: "burst", status: 429, info: { retryAfterMs: MAX_RETRY_WAIT_MS } })).not.toBeNull();
  });

  it("does not retry what a retry cannot fix", () => {
    for (const [kind, status] of [
      ["daily-quota", 429],
      ["key", 401],
      ["timeout", undefined],
      ["other", 400],
      ["overloaded", 500],
      ["overloaded", 502],
    ] as const) {
      expect(retryPlan({ ...base, kind, status, info: {} }), `${kind} ${status}`).toBeNull();
    }
  });

  it("does not wait again once a section has taken long", () => {
    expect(retryPlan({ ...base, kind: "burst", status: 429, info: {}, elapsedMs: RETRY_BUDGET_MS + 1 })).toBeNull();
    expect(retryPlan({ ...base, kind: "invalid-output", status: 400, info: {}, elapsedMs: RETRY_BUDGET_MS + 1 })).toBeNull();
  });
});

describe("hedgeAllowed", () => {
  it("does not race a writing section against the lightest model while a better one is working", () => {
    expect(hedgeAllowed({ role: "writer", nextIsLight: true, active: 1 })).toBe(false);
    expect(hedgeAllowed({ role: "writer", nextIsLight: false, active: 1 })).toBe(true);
    expect(hedgeAllowed({ role: "writer", nextIsLight: true, active: 0 })).toBe(true);
    expect(hedgeAllowed({ role: "fast", nextIsLight: true, active: 1 })).toBe(true);
  });
});

describe("rateLimitInfo", () => {
  const body =
    "Rate limit reached for model `m` in organization `org_SECRETORGID123` service tier `on_demand` on tokens per minute (TPM): Limit 8000, Used 6100, Requested 3600. Please try again in 3.19s.";

  it("reads which limit, and the numbers, from the body and the headers", () => {
    const info = rateLimitInfo({
      message: "Rate limit reached",
      responseBody: body,
      responseHeaders: { "Retry-After": "4", "x-ratelimit-remaining-tokens": "1900", "x-ratelimit-remaining-requests": "997" },
    });
    expect(info).toEqual({
      limit: "tpm",
      max: 8000,
      used: 6100,
      requested: 3600,
      retryAfterMs: 4000,
      remainingTokens: 1900,
      remainingRequests: 997,
    });
  });

  it("falls back to the wait named in the body when there is no header", () => {
    expect(rateLimitInfo({ responseBody: body }).retryAfterMs).toBe(3190);
  });

  it("writes only a label and numbers, never an id from the body", () => {
    const line = infoFields(rateLimitInfo({ responseBody: body, responseHeaders: { "retry-after": "4" } }));
    expect(line).toBe("limit=tpm,max=8000,used=6100,requested=3600,retry_after_ms=4000");
    expect(line).not.toContain("org_");
    expect(line).not.toContain("SECRET");
  });

  it("reads units", () => {
    expect(durationMs("885ms")).toBe(885);
    expect(durationMs("6s")).toBe(6000);
    expect(durationMs("2.5")).toBe(2500);
    expect(durationMs("1m")).toBe(60000);
    expect(durationMs("soon")).toBeUndefined();
  });

  it("copes with an error that has nothing to read", () => {
    expect(infoFields(rateLimitInfo(new Error("plain")))).toBe("");
    expect(infoFields(rateLimitInfo(undefined))).toBe("");
  });
});
