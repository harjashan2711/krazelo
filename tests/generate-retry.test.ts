import { APICallError } from "@ai-sdk/provider";
import { simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Source } from "@/lib/server/source";
import type { StreamEvent } from "@/lib/types";

// A real section is run against fake models that fail on cue. What is under test is the policy: when a
// model is tried again, when the next one is asked, and when a model is marked unhealthy.

const registry = new Map<string, MockLanguageModelV4>();
let chainIds: string[] = [];
const waits: number[] = [];

vi.mock("@/lib/server/models", async (original) => {
  const actual = await original<typeof import("@/lib/server/models")>();
  return {
    ...actual,
    modelChain: () => chainIds,
    intendedModel: () => chainIds[0],
    isLightModel: (id: string) => /lite/i.test(id),
    modelFor: (id: string) => registry.get(id),
  };
});
vi.mock("@/lib/server/retry", async (original) => {
  const actual = await original<typeof import("@/lib/server/retry")>();
  // Waiting is recorded, not done, so the tests run at full speed and can check how long a wait was meant to be.
  return { ...actual, sleep: async (ms: number) => void waits.push(ms) };
});

const { generateSections } = await import("@/lib/server/generate");
const { orderByHealth, isModelExhausted } = await import("@/lib/server/models");

const usage = {
  inputTokens: { total: 3, noCache: 3, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 10, text: 10, reasoning: undefined },
};
const goodJson = JSON.stringify({ angle: "one idea", post: "A short post about a talk on warm-ups and humming." });

const works = async () => ({
  stream: simulateReadableStream({
    chunks: [
      { type: "text-start" as const, id: "t" },
      { type: "text-delta" as const, id: "t", delta: goodJson },
      { type: "text-end" as const, id: "t" },
      { type: "finish" as const, finishReason: { unified: "stop" as const, raw: undefined }, usage },
    ],
  }),
});

const fails = (statusCode: number, message: string, headers: Record<string, string> = {}, body = "") => async () => {
  throw new APICallError({ message, url: "https://example.test", requestBodyValues: {}, statusCode, responseHeaders: headers, responseBody: body });
};

const INVALID = fails(400, "Failed to validate JSON. Please adjust your prompt. See 'failed_generation' for more details.");
const RATE_LIMIT = (retryAfter = "1") =>
  fails(429, "Rate limit reached", { "retry-after": retryAfter }, "Rate limit reached for model on tokens per minute (TPM): Limit 8000, Used 6100, Requested 3600. Please try again in 3.19s.");

function model(id: string, script: Array<() => Promise<unknown>>) {
  const queue = [...script];
  const m = new MockLanguageModelV4({
    modelId: id,
    doStream: (async () => (queue.shift() ?? works)()) as never,
  });
  registry.set(id, m);
  return m;
}

const source: Source = {
  sourceId: "paste:test",
  videoId: "pasted",
  title: "A talk",
  author: "Direct source",
  origin: "paste",
  segments: [{ sec: 0, text: "A short talk on warm-ups and humming before you speak." }],
  hasTiming: false,
  usedShowNotesOnly: false,
};
const voice = { tone: "t", audience: "a", voiceSample: "", includeEmojis: false, avoidWords: [], signOff: "" };

async function run(hedgeAfterMs?: number) {
  const events: StreamEvent[] = [];
  await generateSections({ source, voice, sections: ["linkedin"], emit: (e) => events.push(e), hedgeAfterMs });
  const final = events.find((e) => e.type === "section" && e.final);
  return {
    events,
    wrote: final && final.type === "section" ? (final.data as string) : undefined,
    notices: events.filter((e) => e.type === "notice"),
    errors: events.filter((e) => e.type === "section-error"),
  };
}

const clearHealth = () => {
  const g = globalThis as unknown as Record<string, Map<string, number> | undefined>;
  g.__scriptmatrixModelHealth?.clear();
  g.__scriptmatrixModelExhausted?.clear();
};

beforeEach(() => {
  registry.clear();
  waits.length = 0;
  clearHealth();
  vi.spyOn(Math, "random").mockReturnValue(0);
  vi.spyOn(console, "log").mockImplementation(() => undefined);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  chainIds = ["groq:fake-main", "gemini-fake-flash", "gemini-fake-lite"];
});
afterEach(() => vi.restoreAllMocks());

describe("an answer that fails validation", () => {
  it("is tried once more on the same model, asking it to think less, and nothing falls back", async () => {
    const main = model("groq:fake-main", [INVALID]);
    const flash = model("gemini-fake-flash", []);
    const out = await run();

    expect(out.wrote).toContain("short post");
    expect(main.doStreamCalls).toHaveLength(2);
    expect(flash.doStreamCalls).toHaveLength(0);
    expect(main.doStreamCalls[0].providerOptions?.groq).toBeUndefined();
    expect(main.doStreamCalls[1].providerOptions?.groq).toMatchObject({ reasoningEffort: "low" });
    expect(waits).toEqual([0]);
    expect(out.notices).toEqual([]);
  });

  it("does not move the model down the line, even when the retry fails too", async () => {
    model("groq:fake-main", [INVALID, INVALID]);
    model("gemini-fake-flash", []);
    const out = await run();

    // The next model wrote it...
    expect(out.wrote).toContain("short post");
    // ...but the first one is still first in line for the next section and the next run.
    expect(orderByHealth(chainIds)[0]).toBe("groq:fake-main");
    expect(isModelExhausted("groq:fake-main")).toBe(false);
  });

  it("is retried only once", async () => {
    const main = model("groq:fake-main", [INVALID, INVALID, INVALID]);
    model("gemini-fake-flash", []);
    await run();
    expect(main.doStreamCalls).toHaveLength(2);
  });
});

describe("a rate limit or a busy service", () => {
  it("waits for Retry-After, then tries the same model again, without marking it", async () => {
    const main = model("groq:fake-main", [RATE_LIMIT("3")]);
    const flash = model("gemini-fake-flash", []);
    const out = await run();

    expect(main.doStreamCalls).toHaveLength(2);
    expect(flash.doStreamCalls).toHaveLength(0);
    expect(waits).toEqual([3000]);
    expect(out.wrote).toBeDefined();
    expect(orderByHealth(chainIds)[0]).toBe("groq:fake-main");
    // The second try does not lower the reasoning: that is only for answers that failed validation.
    expect(main.doStreamCalls[1].providerOptions?.groq).toBeUndefined();
  });

  it("adds a jittered wait on top, and uses a short default when no Retry-After is sent", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    model("gemini-fake-flash", []);
    model("groq:fake-main", [fails(503, "This model is currently experiencing high demand.")]);
    await run();
    expect(waits).toEqual([1500 + 200]);
  });

  it("goes to the next model at once when Retry-After is longer than a short wait", async () => {
    const main = model("groq:fake-main", [RATE_LIMIT("30")]);
    const flash = model("gemini-fake-flash", []);
    const out = await run();

    expect(main.doStreamCalls).toHaveLength(1);
    expect(flash.doStreamCalls).toHaveLength(1);
    expect(waits).toEqual([]);
    expect(out.wrote).toBeDefined();
    // It was rate limited, so it does go to the back of the line for a moment.
    expect(orderByHealth(chainIds)[0]).not.toBe("groq:fake-main");
  });

  it("fails over after the one retry also fails, and only then marks the model", async () => {
    const main = model("groq:fake-main", [RATE_LIMIT("1"), RATE_LIMIT("1")]);
    const flash = model("gemini-fake-flash", []);
    const lite = model("gemini-fake-lite", []);
    const out = await run();

    expect(main.doStreamCalls).toHaveLength(2);
    expect(flash.doStreamCalls).toHaveLength(1);
    // The full Gemini model wrote it, not the lightest one.
    expect(lite.doStreamCalls).toHaveLength(0);
    expect(out.wrote).toBeDefined();
    expect(orderByHealth(chainIds)[0]).not.toBe("groq:fake-main");
  });

  it("does not retry a spent daily allowance, and remembers it", async () => {
    const main = model("groq:fake-main", [
      fails(429, "Rate limit reached", {}, "Rate limit reached on tokens per day (TPD): Limit 200000, Used 199900, Requested 3600."),
    ]);
    model("gemini-fake-flash", []);
    await run();
    expect(main.doStreamCalls).toHaveLength(1);
    expect(waits).toEqual([]);
    expect(isModelExhausted("groq:fake-main")).toBe(true);
  });

  it("does not retry a bad key", async () => {
    const main = model("groq:fake-main", [fails(401, "Invalid API Key")]);
    model("gemini-fake-flash", []);
    await run();
    expect(main.doStreamCalls).toHaveLength(1);
  });

  it("does not retry a 500, which is not a busy signal", async () => {
    const main = model("groq:fake-main", [fails(500, "Internal error")]);
    model("gemini-fake-flash", []);
    await run();
    expect(main.doStreamCalls).toHaveLength(1);
  });
});

describe("the lightest model", () => {
  const later = (ms: number, then: () => Promise<unknown>) => async () => {
    await new Promise((r) => setTimeout(r, ms));
    return then();
  };

  it("is not started while a better model is still working, even after the first one fails", async () => {
    // The full Gemini model is slow to start, so it is brought in alongside Groq. Groq then fails, and
    // the lightest model must not take over from a model that is about to answer.
    model("groq:fake-main", [later(80, RATE_LIMIT("30"))]);
    const flash = model("gemini-fake-flash", [later(250, works)]);
    const lite = model("gemini-fake-lite", []);
    const out = await run(25);

    expect(flash.doStreamCalls).toHaveLength(1);
    expect(lite.doStreamCalls).toHaveLength(0);
    expect(out.wrote).toBeDefined();
  });

  it("does take over when the better models have failed", async () => {
    model("groq:fake-main", [fails(500, "boom")]);
    model("gemini-fake-flash", [fails(500, "boom")]);
    const lite = model("gemini-fake-lite", []);
    const out = await run(25);
    expect(lite.doStreamCalls).toHaveLength(1);
    expect(out.wrote).toBeDefined();
  });
});

describe("when every model fails", () => {
  it("says so, and the retries stay within one try each", async () => {
    const a = model("groq:fake-main", [RATE_LIMIT("1"), RATE_LIMIT("1")]);
    const b = model("gemini-fake-flash", [fails(500, "boom")]);
    const c = model("gemini-fake-lite", [fails(500, "boom")]);
    const out = await run();
    expect(out.wrote).toBeUndefined();
    expect(out.errors).toHaveLength(1);
    expect([a.doStreamCalls.length, b.doStreamCalls.length, c.doStreamCalls.length]).toEqual([2, 1, 1]);
  });
});
