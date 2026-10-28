// Time markers are data about where something was said, kept for the "Said at 0:25" label and the
// clip and chapter positions. They are not facts about the video, and a post that says "At 25 seconds
// I started writing the solution" has turned a marker into a made-up claim. This finds those mentions
// and removes the ones that can be removed safely.

import { numberToWords } from "./number-words";

const CLOCK = String.raw`\d{1,2}:\d{2}(?::\d{2})?`;
const AMOUNT = String.raw`\d+(?:\.\d+)?[- ]?(?:seconds?|secs?|minutes?|mins?)`;
const LEAD = String.raw`(?:at|after|around|by|near)\s+(?:the\s+)?(?:(?:about|around|roughly)\s+)?`;

// "at 25 seconds", "after 53 seconds", "at the 2:03 mark", with an optional "in" or "mark".
const PHRASE = new RegExp(String.raw`\b${LEAD}(?:${AMOUNT}|${CLOCK}(?!\s*[ap]\.?m\b))(?:\s+(?:in|mark))?`, "gi");
// "[25s 0:25]", "[25s]", "(0:25)", "(at 2:03)".
const BRACKET = new RegExp(String.raw`\s*[\[(]\s*(?:at\s+)?(?:${CLOCK}|\d+s(?:\s+${CLOCK})?)\s*[\])]`, "gi");
// A sentence that opens with the phrase: the rest still reads without it. The last group is the word that follows.
const LEADING = new RegExp(
  String.raw`(^|[.!?]["”']?\s+|\n\s*)(?:at|after|around|by|near)\s+(?:the\s+)?(?:(?:about|around|roughly)\s+)?(?:${AMOUNT}|${CLOCK})(?:\s+(?:in|mark))?\s*,?\s+(\S)`,
  "gi"
);

/** True when the talk itself says this duration or clock time, so it is a fact and not a marker. */
function saidInTalk(phrase: string, corpus: string): boolean {
  const clock = new RegExp(CLOCK).exec(phrase);
  if (clock) return corpus.includes(clock[0]);
  const amount = /(\d+(?:\.\d+)?)[- ]?(sec|min)/i.exec(phrase);
  if (!amount) return false;
  const n = amount[1];
  const words = Number.isInteger(Number(n)) ? numberToWords(Number(n)).replace(/ /g, "[- ]") : n;
  return new RegExp(String.raw`(?:\b${n}|\b${words})[- ]?${amount[2]}`, "i").test(corpus);
}

/** Mentions of a time marker in a post: the exact text of each one the talk does not itself say. */
export function findTimestampMentions(text: string, corpus: string): string[] {
  const found: string[] = [];
  for (const m of text.matchAll(PHRASE)) if (!saidInTalk(m[0], corpus)) found.push(m[0]);
  for (const m of text.matchAll(BRACKET)) if (!saidInTalk(m[0], corpus)) found.push(m[0].trim());
  return found;
}

/**
 * Remove time markers that can go without changing what the sentence says: bracketed ones, and a
 * clause that opens a sentence ("At 25 seconds, I started…" becomes "I started…"). A marker in the
 * middle of a sentence is left for the claim check to flag.
 */
export function stripTimestampMentions(text: string, corpus: string): string {
  return text
    .replace(LEADING, (whole, lead: string, next: string) => (saidInTalk(whole, corpus) ? whole : lead + next.toUpperCase()))
    .replace(BRACKET, (whole) => (saidInTalk(whole, corpus) ? whole : ""));
}
