// Turning what a model provider said into a sentence a person can act on. A section can fail on
// several models in a row, so every failure is looked at and the most useful one wins.

export const DAILY_LIMIT_MESSAGE =
  "ScriptMatrix has reached its daily AI limit. It resets within 24 hours, so please try again then.";

const BUSY_MESSAGE = "The AI service is busy right now. Try this section again in a minute.";
const KEY_MESSAGE = "The AI service rejected the API key. Check GOOGLE_GENERATIVE_AI_API_KEY.";
const GENERIC_MESSAGE = "This section could not be generated. Try again.";

/** A quota that is spent for the day, as opposed to a burst of requests that will clear in a minute. */
export const isDailyQuota = (message: string) => /per[ _-]?day|daily/i.test(message) && /quota|exceeded|exhausted|limit/i.test(message);

const isBusy = (message: string) => /quota|rate|429|exhausted|overloaded|503/i.test(message);
const isKeyProblem = (message: string) => /api key|permission|unauthor|403|401/i.test(message);

/** Pick the message to show from every failure a section had, most actionable first. */
export function explainFailure(messages: string[]): string {
  if (messages.some(isDailyQuota)) return DAILY_LIMIT_MESSAGE;
  if (messages.some(isKeyProblem)) return KEY_MESSAGE;
  if (messages.some(isBusy)) return BUSY_MESSAGE;
  return GENERIC_MESSAGE;
}
