import { describe, expect, it } from "vitest";
import { DAILY_LIMIT_MESSAGE, explainFailure, isDailyQuota } from "@/lib/server/errors";

// The wording below is what the provider really returned on the free tier.
const DAILY =
  "You exceeded your current quota, please check your plan and billing details. * Quota exceeded for metric: generativelanguage.googleapis.com/generate_content_free_tier_requests, limit: 20, model: gemini-3.8-flash, description: Generate content requests per day limit exceeded on Free Tier.";
const PER_MINUTE = "429 Too Many Requests: rate limit exceeded, retry in 12s";

describe("explainFailure", () => {
  it("recognises a spent daily allowance", () => {
    expect(isDailyQuota(DAILY)).toBe(true);
    expect(isDailyQuota(PER_MINUTE)).toBe(false);
  });

  it("reports the daily limit even when a later fallback only timed out", () => {
    // The first model hit the daily quota; the fallback then produced nothing in time.
    expect(explainFailure([DAILY, "This operation was aborted"])).toBe(DAILY_LIMIT_MESSAGE);
  });

  it("calls a burst of requests busy, not a daily limit", () => {
    expect(explainFailure([PER_MINUTE])).toMatch(/busy right now/);
  });

  it("points at the key when the key is the problem", () => {
    expect(explainFailure(["403 permission denied: API key not valid"])).toMatch(/API key/);
  });

  it("falls back to a plain message for anything else", () => {
    expect(explainFailure(["This operation was aborted"])).toBe("This section could not be generated. Try again.");
    expect(explainFailure([])).toBe("This section could not be generated. Try again.");
  });
});
