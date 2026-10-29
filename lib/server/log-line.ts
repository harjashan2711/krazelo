// One line per section saying which model wrote it and why it was not the first choice. Built only
// from provider, model id, timings, an HTTP status and a reason kind: never a key, a header, a prompt,
// a transcript or the text of an error message.

import { classifyFailure } from "./errors";
import { PRODUCT_NAME } from "../site";

export interface Attempt {
  /** Where this model stood in the chain. Attempts finish in any order, so the line is built in this one. */
  order: number;
  model: string;
  /** "cancelled" is a model that lost the race to another one, or was stopped by the person. */
  outcome: "ok" | "failed" | "cancelled";
  /** A short kind such as daily-quota, overloaded, timeout or too-slow. */
  reason?: string;
  status?: number;
  /** Rate-limit numbers from `infoFields`: a label and numbers only. */
  info?: string;
  tokens?: { in?: number; out?: number };
  ms: number;
}

const GROQ_PREFIX = "groq:";

export const providerOf = (modelId: string) => (modelId.startsWith(GROQ_PREFIX) ? "groq" : "gemini");
const bare = (modelId: string) => modelId.replace(GROQ_PREFIX, "");
/** Only characters a model id has, so nothing odd can ride along into a log. */
const safe = (value: string) => value.replace(/[^\w./:@-]/g, "");
/**
 * The rate-limit fields, kept only if each one is a known name with a number (or a limit label) as its
 * value. Anything else is dropped, so nothing but those can reach a log through here.
 */
const INFO_FIELD = /^(?:limit|max|used|requested|remaining_tokens|remaining_requests|retry_after_ms)=(?:\d+|tpm|rpm|tpd|rpd)$/;
const safeInfo = (value: string) =>
  value
    .split(",")
    .filter((field) => INFO_FIELD.test(field))
    .join(",");
const label = (modelId: string) => `${providerOf(modelId)}/${safe(bare(modelId))}`;

/** The HTTP status a provider error carried, and nothing else from it. */
export function statusOf(err: unknown): number | undefined {
  const status = (err as { statusCode?: unknown } | null)?.statusCode;
  return typeof status === "number" ? status : undefined;
}

/** A reason kind for a failed attempt. `message` is only read to classify, never returned. */
export function reasonFor(message: string, timedOut: boolean): string {
  return timedOut ? "too-slow" : classifyFailure(message);
}

/** What happened on one model, in a few characters: ok, a reason with its status, or "lost" if another won first. */
function step(a: Attempt): string {
  if (a.outcome === "ok") return `${label(a.model)}:ok`;
  if (a.outcome === "cancelled") return `${label(a.model)}:lost`;
  const kept = a.info ? safeInfo(a.info) : "";
  const detail = kept ? `(${kept})` : "";
  return `${label(a.model)}:${safe(a.reason ?? "failed")}${a.status ? `/${a.status}` : ""}${detail}`;
}

export function sectionLine({ section, attempts: unordered, ms }: { section: string; attempts: Attempt[]; ms: number }): string {
  const attempts = [...unordered].sort((a, b) => a.order - b.order);
  const won = attempts.find((a) => a.outcome === "ok");
  const first = attempts[0];
  const parts = [`section=${safe(section)}`];

  if (won && won === first) {
    parts.push(`provider=${providerOf(won.model)}`, `model=${safe(bare(won.model))}`, "outcome=ok");
  } else if (won && first && won.model === first.model) {
    // The same model failed once and then wrote it: a retry, not a fallback.
    parts.push(
      `provider=${providerOf(won.model)}`,
      `model=${safe(bare(won.model))}`,
      "outcome=retried",
      `reason=${safe(first.reason ?? "unknown")}`
    );
  } else if (won && first) {
    // The first choice did not write it. If it failed, that is the reason; if it lost the race, it was too slow.
    const why = attempts.find((a) => a !== won && a.outcome !== "ok");
    parts.push(
      `provider=${providerOf(won.model)}`,
      `model=${safe(bare(won.model))}`,
      "outcome=fallback",
      `from=${label(first.model)}`,
      `reason=${first.outcome === "cancelled" ? "too-slow" : (why?.reason ?? "unknown")}`
    );
  } else {
    const failed = attempts.find((a) => a.outcome === "failed");
    parts.push("outcome=failed", `reason=${failed?.reason ?? "stopped"}`);
  }
  // Every model that was tried, in order, so a run that fell through the whole chain can be read at a glance.
  if (attempts.length > 1 || !won) parts.push(`path=${attempts.map(step).join(">") || "none"}`);
  if (won?.tokens && (won.tokens.in !== undefined || won.tokens.out !== undefined)) {
    parts.push(`tokens=${won.tokens.in ?? "?"}/${won.tokens.out ?? "?"}`);
  }
  parts.push(`ms=${Math.round(ms)}`);
  return `[${PRODUCT_NAME}] ${parts.join(" ")}`;
}
