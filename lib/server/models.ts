import { google } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import type { LanguageModel } from "ai";
import { PRODUCT_NAME } from "../site";

// gemini-2.0-flash was shut down on 2026-06-01 and gemini-2.5-flash is restricted to existing
// users, so the defaults are the current stable Flash and Flash-Lite. Override via env.
const WRITER = process.env.GEMINI_WRITER_MODEL?.trim() || "gemini-3.8-flash";
const FAST = process.env.GEMINI_FAST_MODEL?.trim() || "gemini-3.5-flash-lite";

export type ModelRole = "writer" | "fast";

// Model ids from Groq carry this prefix so one string says which provider to call.
const GROQ_PREFIX = "groq:";
const isGroqId = (id: string) => id.startsWith(GROQ_PREFIX);

/**
 * Groq writes only when it is asked for by name AND has a key and a model. A Groq key can exist
 * for audio transcription alone, and having it must never change who writes the posts.
 */
export function groqWriterId(): string | null {
  if (process.env.WRITER_PROVIDER?.trim().toLowerCase() !== "groq") return null;
  const model = process.env.GROQ_WRITER_MODEL?.trim();
  if (!process.env.GROQ_API_KEY?.trim() || !model) {
    warnOnce("WRITER_PROVIDER=groq needs GROQ_API_KEY and GROQ_WRITER_MODEL. Writing with Gemini instead.");
    return null;
  }
  return `${GROQ_PREFIX}${model}`;
}

const warned = new Set<string>();
function warnOnce(message: string) {
  if (warned.has(message)) return;
  warned.add(message);
  console.warn(`[${PRODUCT_NAME}] ${message}`);
}

/** Models to try for a role, best first. The other role's model is the failover. */
export function modelChain(role: ModelRole): string[] {
  const groq = groqWriterId();
  const gemini = Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim());
  const google = role === "writer" ? [WRITER, FAST] : [FAST, WRITER];
  // Groq leads the writing roles it was asked for; Gemini, when it has a key, is the fallback.
  const chain = groq ? [groq, ...(gemini ? google : [])] : google;
  return [...new Set(role === "fast" && groq && gemini ? [...google, groq] : chain)];
}

let groqProvider: ReturnType<typeof createGroq> | undefined;

export function modelFor(id: string): LanguageModel {
  if (isGroqId(id)) {
    groqProvider ??= createGroq({ apiKey: process.env.GROQ_API_KEY });
    return groqProvider(id.slice(GROQ_PREFIX.length));
  }
  return google(id);
}

// --- Short-term model health ---------------------------------------------------
// Free-tier models go through overloaded periods (503s, minutes-long stalls). After a failure a
// model is moved to the back of the line for a while, so the next section or request does not
// pay the same wait again. A spent daily quota is remembered for longer: it will not clear in
// 90 seconds, and asking again only makes the person wait for the same refusal.

const UNHEALTHY_FOR_MS = 90_000;
const EXHAUSTED_FOR_MS = 60 * 60_000;

const healthStore = globalThis as unknown as {
  __scriptmatrixModelHealth?: Map<string, number>;
  __scriptmatrixModelExhausted?: Map<string, number>;
};

function healthMap() {
  healthStore.__scriptmatrixModelHealth ??= new Map();
  return healthStore.__scriptmatrixModelHealth;
}

function exhaustedMap() {
  healthStore.__scriptmatrixModelExhausted ??= new Map();
  return healthStore.__scriptmatrixModelExhausted;
}

export function markModelFailure(id: string, now = Date.now()): void {
  healthMap().set(id, now + UNHEALTHY_FOR_MS);
}

/** The model's daily allowance is spent. It is tried again after an hour, so no reset time is assumed. */
export function markModelExhausted(id: string, now = Date.now()): void {
  exhaustedMap().set(id, now + EXHAUSTED_FOR_MS);
  markModelFailure(id, now);
}

export function markModelSuccess(id: string): void {
  healthMap().delete(id);
  exhaustedMap().delete(id);
}

export function isModelExhausted(id: string, now = Date.now()): boolean {
  return (exhaustedMap().get(id) ?? 0) > now;
}

/** True when every model the app could use has a spent daily allowance. */
export function allModelsExhausted(now = Date.now()): boolean {
  const ids = new Set([...modelChain("writer"), ...modelChain("fast")]);
  return [...ids].every((id) => isModelExhausted(id, now));
}

/** Healthy models first, recently failed ones last. Order within each group is preserved. */
export function orderByHealth(chain: string[], now = Date.now()): string[] {
  const until = healthMap();
  const ok = chain.filter((id) => (until.get(id) ?? 0) <= now);
  const bad = chain.filter((id) => (until.get(id) ?? 0) > now);
  return [...ok, ...bad];
}

/**
 * Thinking is the biggest latency cost for drafting, and these tasks do not need much of it.
 * Flash-Lite accepts "minimal"; the full Flash model rejects it and needs "low". The option is
 * Gemini's own, so other providers get none.
 */
export function fastThinking(modelId: string): Record<string, { thinkingConfig: { thinkingLevel: "minimal" | "low" } }> {
  if (isGroqId(modelId)) return {};
  const level = /lite/i.test(modelId) ? ("minimal" as const) : ("low" as const);
  return { google: { thinkingConfig: { thinkingLevel: level } } };
}

/**
 * Provider settings for one try. Gemini always gets its low thinking level. Groq gets none on the first
 * try and asks for less reasoning on a retry, which leaves more of the output for the answer itself.
 */
export function providerOptionsFor(
  modelId: string,
  options: { lowReasoning?: boolean } = {}
): Record<string, Record<string, string | { thinkingLevel: "minimal" | "low" }>> {
  if (isGroqId(modelId)) return options.lowReasoning ? { groq: { reasoningEffort: "low" } } : {};
  return fastThinking(modelId);
}

/** The Flash-Lite tier. A section is not handed to it while a better model is still working on it. */
export const isLightModel = (modelId: string) => /lite/i.test(modelId);

/** True when something is configured to write: a Gemini key, or Groq chosen on purpose. */
export function hasApiKey(): boolean {
  return Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()) || groqWriterId() !== null;
}

export function isMockMode(): boolean {
  return process.env.SCRIPTMATRIX_MOCK === "1";
}

/** The first-choice model for a role, ignoring health. A section written by anything else was degraded. */
export function intendedModel(role: ModelRole): string {
  return modelChain(role)[0];
}
