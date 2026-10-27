import { google } from "@ai-sdk/google";

// gemini-2.0-flash was shut down on 2026-06-01 and gemini-2.5-flash is restricted to existing
// users, so the defaults are the current stable Flash and Flash-Lite. Override via env.
const WRITER = process.env.GEMINI_WRITER_MODEL?.trim() || "gemini-3.8-flash";
const FAST = process.env.GEMINI_FAST_MODEL?.trim() || "gemini-3.5-flash-lite";

export type ModelRole = "writer" | "fast";

/** Models to try for a role, best first. The other role's model is the failover. */
export function modelChain(role: ModelRole): string[] {
  const chain = role === "writer" ? [WRITER, FAST] : [FAST, WRITER];
  return [...new Set(chain)];
}

export function modelFor(id: string) {
  return google(id);
}

// --- Short-term model health ---------------------------------------------------
// Free-tier models go through overloaded periods (503s, minutes-long stalls). After a failure a
// model is moved to the back of the line for a while, so the next section or request does not
// pay the same wait again.

const UNHEALTHY_FOR_MS = 90_000;

const healthStore = globalThis as unknown as {
  __scriptmatrixModelHealth?: Map<string, number>;
};

function healthMap() {
  healthStore.__scriptmatrixModelHealth ??= new Map();
  return healthStore.__scriptmatrixModelHealth;
}

export function markModelFailure(id: string): void {
  healthMap().set(id, Date.now() + UNHEALTHY_FOR_MS);
}

export function markModelSuccess(id: string): void {
  healthMap().delete(id);
}

/** Healthy models first, recently failed ones last. Order within each group is preserved. */
export function orderByHealth(chain: string[]): string[] {
  const now = Date.now();
  const until = healthMap();
  const ok = chain.filter((id) => (until.get(id) ?? 0) <= now);
  const bad = chain.filter((id) => (until.get(id) ?? 0) > now);
  return [...ok, ...bad];
}

/**
 * Thinking is the biggest latency cost for drafting, and these tasks do not need much of it.
 * Flash-Lite accepts "minimal"; the full Flash model rejects it and needs "low".
 */
export function fastThinking(modelId: string) {
  const level = /lite/i.test(modelId) ? ("minimal" as const) : ("low" as const);
  return { google: { thinkingConfig: { thinkingLevel: level } } };
}

export function hasApiKey(): boolean {
  return Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim());
}

export function isMockMode(): boolean {
  return process.env.SCRIPTMATRIX_MOCK === "1";
}
