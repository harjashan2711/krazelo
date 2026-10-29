import { PRODUCT_NAME } from "../site";
// Turning what a model provider said into a sentence a person can act on. A section can fail on
// several models in a row, so every failure is looked at and the most useful one wins.

export const DAILY_LIMIT_MESSAGE =
  `${PRODUCT_NAME} has reached its daily AI limit. It resets within 24 hours, so please try again then.`;

const BUSY_MESSAGE = "The AI service is busy right now. Try this section again in a minute.";
const KEY_MESSAGE = "The AI service rejected the API key. Check GOOGLE_GENERATIVE_AI_API_KEY.";
const GENERIC_MESSAGE = "This section could not be generated. Try again.";

/** A quota that is spent for the day, as opposed to a burst of requests that will clear in a minute. */
export const isDailyQuota = (message: string) => /per[ _-]?day|daily/i.test(message) && /quota|exceeded|exhausted|limit/i.test(message);

const isBusy = (message: string) => /quota|rate|429|exhausted|overloaded|503/i.test(message);
const isKeyProblem = (message: string) => /api key|permission|unauthor|\b403\b|\b401\b/i.test(message);

export type FailureKind = "daily-quota" | "burst" | "overloaded" | "key" | "timeout" | "invalid-output" | "other";

/**
 * The model answered, but not in the shape asked for: Groq's 400 "Failed to validate JSON", or the SDK's
 * "No object generated". It says nothing about whether the model is healthy.
 */
const isInvalidOutput = (message: string) =>
  /failed to validate json|json_validate_failed|failed_generation|no object generated|type validation failed/i.test(message);

/**
 * A readable line for any thrown value. Provider errors carry an HTTP status and a response body
 * as separate fields, and the daily-limit wording is often only in the body, so both are included.
 */
export function describeError(err: unknown): string {
  if (!(err instanceof Error)) return String(err);
  const { statusCode, responseBody } = err as { statusCode?: number; responseBody?: string };
  const parts = [typeof statusCode === "number" ? String(statusCode) : "", err.message, responseBody?.slice(0, 600) ?? ""];
  return parts.filter(Boolean).join(" ");
}

/** What kind of failure a described error is. Status codes are checked before wording. */
export function classifyFailure(message: string): FailureKind {
  if (isDailyQuota(message)) return "daily-quota";
  if (isInvalidOutput(message)) return "invalid-output";
  // `describeError` puts the HTTP status first. It is the most reliable thing in the message: a 429
  // body can contain ids with "401" or "403" in them, and that is still a rate limit, not a bad key.
  const status = /^(\d{3})\b/.exec(message.trim())?.[1];
  if (status === "401" || status === "403") return "key";
  if (status === "429") return "burst";
  if (status && status.startsWith("5")) return "overloaded";
  if (/\b(401|403)\b/.test(message) || isKeyProblem(message)) return "key";
  if (/\b(500|502|503|504|529)\b|overloaded|unavailable/i.test(message)) return "overloaded";
  if (isBusy(message)) return "burst";
  if (/abort|timed? ?out|timeout|no output in time/i.test(message)) return "timeout";
  return "other";
}

/** Pick the message to show from every failure a section had, most actionable first. */
export function explainFailure(messages: string[]): string {
  const kinds = messages.map(classifyFailure);
  if (kinds.includes("daily-quota")) return DAILY_LIMIT_MESSAGE;
  if (kinds.includes("key")) return KEY_MESSAGE;
  if (kinds.includes("burst") || kinds.includes("overloaded")) return BUSY_MESSAGE;
  return GENERIC_MESSAGE;
}
