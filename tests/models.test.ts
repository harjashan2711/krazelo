import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  allModelsExhausted,
  fastThinking,
  hasApiKey,
  isModelExhausted,
  markModelExhausted,
  markModelFailure,
  markModelSuccess,
  modelChain,
  orderByHealth,
} from "@/lib/server/models";

const clearHealth = () => {
  const g = globalThis as unknown as Record<string, Map<string, number> | undefined>;
  g.__scriptmatrixModelHealth?.clear();
  g.__scriptmatrixModelExhausted?.clear();
};

beforeEach(() => {
  clearHealth();
  vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", "g-key");
  vi.stubEnv("WRITER_PROVIDER", "");
  vi.stubEnv("GROQ_API_KEY", "");
  vi.stubEnv("GROQ_WRITER_MODEL", "");
});
afterEach(() => vi.unstubAllEnvs());

describe("writer provider", () => {
  it("is Gemini by default", () => {
    expect(modelChain("writer").some((id) => id.startsWith("groq:"))).toBe(false);
  });

  it("ignores a Groq key that is only there for transcription", () => {
    vi.stubEnv("GROQ_API_KEY", "q-key");
    vi.stubEnv("GROQ_WRITER_MODEL", "some-model");
    expect(modelChain("writer").some((id) => id.startsWith("groq:"))).toBe(false);
  });

  it("needs the name, the key and a model", () => {
    vi.stubEnv("WRITER_PROVIDER", "groq");
    expect(modelChain("writer").some((id) => id.startsWith("groq:"))).toBe(false);
    vi.stubEnv("GROQ_API_KEY", "q-key");
    expect(modelChain("writer").some((id) => id.startsWith("groq:"))).toBe(false);
    vi.stubEnv("GROQ_WRITER_MODEL", "some-model");
    expect(modelChain("writer")[0]).toBe("groq:some-model");
  });

  it("keeps Gemini as the fallback and for the fast sections", () => {
    vi.stubEnv("WRITER_PROVIDER", "groq");
    vi.stubEnv("GROQ_API_KEY", "q-key");
    vi.stubEnv("GROQ_WRITER_MODEL", "some-model");
    expect(modelChain("writer").length).toBe(3);
    expect(modelChain("fast")[0]).not.toMatch(/^groq:/);
  });

  it("can run on Groq alone", () => {
    vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", "");
    vi.stubEnv("WRITER_PROVIDER", "groq");
    vi.stubEnv("GROQ_API_KEY", "q-key");
    vi.stubEnv("GROQ_WRITER_MODEL", "some-model");
    expect(modelChain("writer")).toEqual(["groq:some-model"]);
    expect(modelChain("fast")).toEqual(["groq:some-model"]);
    expect(hasApiKey()).toBe(true);
    expect(fastThinking("groq:some-model")).toEqual({});
  });

  it("reports no key when nothing is configured", () => {
    vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", "");
    expect(hasApiKey()).toBe(false);
  });
});

describe("model health", () => {
  it("moves a failed model to the back for a short while", () => {
    const [a, b] = modelChain("writer");
    markModelFailure(a, 1_000);
    expect(orderByHealth([a, b], 1_500)).toEqual([b, a]);
    expect(orderByHealth([a, b], 1_000 + 91_000)).toEqual([a, b]);
  });

  it("remembers a spent daily allowance for an hour, then tries again", () => {
    const [a] = modelChain("writer");
    markModelExhausted(a, 0);
    expect(isModelExhausted(a, 59 * 60_000)).toBe(true);
    expect(isModelExhausted(a, 61 * 60_000)).toBe(false);
  });

  it("is only 'all exhausted' when every model is", () => {
    const ids = [...new Set([...modelChain("writer"), ...modelChain("fast")])];
    markModelExhausted(ids[0]);
    expect(allModelsExhausted()).toBe(ids.length === 1);
    for (const id of ids) markModelExhausted(id);
    expect(allModelsExhausted()).toBe(true);
    markModelSuccess(ids[0]);
    expect(allModelsExhausted()).toBe(false);
  });
});
