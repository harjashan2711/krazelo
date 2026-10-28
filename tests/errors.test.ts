import { describe, expect, it } from "vitest";
import { classifyFailure, DAILY_LIMIT_MESSAGE, describeError, explainFailure, isDailyQuota } from "@/lib/server/errors";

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

describe("classifyFailure", () => {
  it("sorts failures by what the person can do about them", () => {
    expect(classifyFailure(DAILY)).toBe("daily-quota");
    expect(classifyFailure(PER_MINUTE)).toBe("burst");
    expect(classifyFailure("503 The model is overloaded. Please try again later.")).toBe("overloaded");
    expect(classifyFailure("403 permission denied: API key not valid")).toBe("key");
    expect(classifyFailure("This operation was aborted")).toBe("timeout");
    expect(classifyFailure("something odd")).toBe("other");
  });
});

describe("describeError", () => {
  it("keeps the status code and the response body, where the daily wording often is", () => {
    const err = Object.assign(new Error("Resource exhausted"), {
      statusCode: 429,
      responseBody: '{"error":{"message":"Quota exceeded: requests per day limit exceeded"}}',
    });
    const text = describeError(err);
    expect(text).toContain("429");
    expect(classifyFailure(text)).toBe("daily-quota");
  });

  it("describes things that are not errors", () => {
    expect(describeError("plain")).toBe("plain");
  });
});

describe("status before wording", () => {
  // A real shape of the problem: a rate-limit body that carries ids with 401 and 403 inside them.
  const RATE_LIMIT = "429 Rate limit reached for model in organization org_01k401abc403xyz on tokens per minute. Please try again in 6s.";

  it("calls a 429 a rate limit even when its body has 401 or 403 inside an id", () => {
    expect(classifyFailure(RATE_LIMIT)).toBe("burst");
    expect(explainFailure([RATE_LIMIT])).toMatch(/busy right now/);
    expect(explainFailure([RATE_LIMIT])).not.toMatch(/API key/);
  });

  it("still calls a real 401 or 403 a key problem", () => {
    expect(classifyFailure("401 Invalid API Key")).toBe("key");
    expect(classifyFailure("403 forbidden")).toBe("key");
  });

  it("calls any 5xx overloaded", () => {
    expect(classifyFailure("500 Internal error")).toBe("overloaded");
    expect(classifyFailure("503 This model is currently experiencing high demand.")).toBe("overloaded");
  });
});

describe("an answer that failed validation", () => {
  const GROQ_400 = "400 Failed to validate JSON. Please adjust your prompt. See 'failed_generation' for more details.";

  it("is its own kind, not 'other'", () => {
    expect(classifyFailure(GROQ_400)).toBe("invalid-output");
    expect(classifyFailure("No object generated: response did not match schema.")).toBe("invalid-output");
    expect(classifyFailure("Type validation failed: Value: {}")).toBe("invalid-output");
  });

  it("is not mistaken for a rate limit, a bad key or a daily limit", () => {
    expect(classifyFailure("400 Bad Request")).toBe("other");
    expect(classifyFailure(GROQ_400)).not.toBe("burst");
    expect(explainFailure([GROQ_400])).toBe("This section could not be generated. Try again.");
  });
});
