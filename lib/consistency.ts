// Counts that a post promises and the list it then gives, inside one post and across formats.
// "Seven deadly sins" followed by six is the kind of slip a reader notices at once.

import type { FormatId, TextFlag } from "./types";

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const COUNT_WORD = WORDS.slice(1).join("|");

// "seven deadly sins", "6 exercises", "three things": a number, up to two describing words, a plural noun.
const STATED = new RegExp(
  `\\b(\\d{1,2}|${COUNT_WORD})\\s+(?:[a-z-]{3,12}\\s+){0,2}?([a-z]{3,}s)\\b`,
  "gi"
);
// Plural nouns that count minutes or people, not a list a post goes on to give.
const NOT_A_LIST = new Set(
  "minutes seconds hours days weeks months years times dollars percent people words characters posts lines paragraphs bullets points thousands millions".split(" ")
);

function toNumber(raw: string): number {
  const n = Number(raw);
  return Number.isNaN(n) ? WORDS.indexOf(raw.toLowerCase()) : n;
}

const ORDINALS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"];
const numberedStart = /^\s*(?:number \d+|no\. ?\d+)\b/i;
const markedStart = /^\s*(?:\d{1,2}[.)]|\d\uFE0F?\u20E3|[①-⑩]|[-•*])\s/;
// "First, …" or "Second is …" at the start of a line or of a sentence. A list written as running
// sentences ("First is gossip. Second is judging.") counts the same as one written as lines.
const ORDINAL_SENTENCE = new RegExp(String.raw`(?:^|\n|(?<=[.!?]["”']?\s))\s*(${ORDINALS.join("|")})\b`, "gi");

export interface ListFound {
  count: number;
  /** Where in the text the list begins. */
  start: number;
}

/** The list a post gives, if it marks one: how many items, and where it starts. */
export function findList(text: string): ListFound | null {
  // Items on lines of their own: numbered, bulleted or "Number 3".
  let marked = 0;
  let markedStartAt = Infinity;
  let offset = 0;
  for (const line of text.split("\n")) {
    if (markedStart.test(line) || numberedStart.test(line)) {
      marked++;
      markedStartAt = Math.min(markedStartAt, offset);
    }
    offset += line.length + 1;
  }

  // Items as sentences: First, Second, Third…
  const seen = new Map<string, number>();
  for (const m of text.matchAll(ORDINAL_SENTENCE)) {
    const word = m[1].toLowerCase();
    if (!seen.has(word)) seen.set(word, (m.index ?? 0) + m[0].length - m[1].length);
  }
  const ordinal = seen.has("first") ? seen.size : 0;
  const ordinalStartAt = seen.get("first") ?? Infinity;

  const count = Math.max(marked, ordinal);
  if (count < 2) return null;
  return { count, start: marked >= ordinal ? markedStartAt : ordinalStartAt };
}

/** The number of items a post lists, when it marks them as a list. Zero when it does not. */
export function countListItems(text: string): number {
  return findList(text)?.count ?? 0;
}

export interface StatedCount {
  count: number;
  noun: string;
  sentence: string;
}

const singular = (noun: string) => noun.toLowerCase().replace(/ies$/, "y").replace(/s$/, "");

/** Every "N things" a text promises, with the sentence that says it. */
export function statedCounts(text: string): StatedCount[] {
  const found: StatedCount[] = [];
  for (const sentence of text.split(/\n+|(?<=[.!?])\s+/)) {
    for (const m of sentence.matchAll(STATED)) {
      const count = toNumber(m[1]);
      const noun = singular(m[2]);
      if (count < 2 || count > 12 || NOT_A_LIST.has(m[2].toLowerCase())) continue;
      found.push({ count, noun, sentence: sentence.trim() });
    }
  }
  return found;
}

type Flag = Omit<TextFlag, "kind" | "reason">;
const flag = (f: Flag, reason: "count" | "cross-format"): TextFlag => ({ kind: "consistency", reason, ...f });

/**
 * A post that says "seven" and lists six. Only the count stated just above the list is compared with it:
 * a later "four foundations" is about something else.
 */
export function checkListCounts(text: string, section: FormatId, index?: number): TextFlag[] {
  const list = findList(text);
  if (!list) return [];
  const above = statedCounts(text)
    .map((stated) => ({ ...stated, at: text.indexOf(stated.sentence) }))
    .filter((stated) => stated.at >= 0 && stated.at <= list.start);
  const stated = above.at(-1);
  if (!stated || stated.count === list.count) return [];
  return [
    flag(
      {
        section,
        index,
        sentence: stated.sentence,
        detail: `Says ${WORDS[stated.count] ?? stated.count} ${stated.noun}s, lists ${WORDS[list.count] ?? list.count}.`,
        severity: "high",
      },
      "count"
    ),
  ];
}

export interface FormatText {
  section: FormatId;
  text: string;
}

/**
 * The same thing counted differently in two formats. When the transcript states the count, the format
 * that disagrees with it is the one flagged; otherwise the later format is.
 */
export function checkAcrossFormats(formats: FormatText[], transcript: string): TextFlag[] {
  const fromTranscript = new Map<string, number>();
  for (const s of statedCounts(transcript)) if (!fromTranscript.has(s.noun)) fromTranscript.set(s.noun, s.count);

  const first = new Map<string, { count: number; section: FormatId }>();
  const flags: TextFlag[] = [];
  const reported = new Set<string>();

  for (const { section, text } of formats) {
    for (const stated of statedCounts(text)) {
      const truth = fromTranscript.get(stated.noun);
      const earlier = first.get(stated.noun);
      const wrong = truth !== undefined ? stated.count !== truth : earlier !== undefined && earlier.count !== stated.count;
      if (!earlier) first.set(stated.noun, { count: stated.count, section });
      const key = `${section}:${stated.sentence}`;
      if (!wrong || reported.has(key)) continue;
      reported.add(key);
      const expected = truth ?? earlier?.count ?? stated.count;
      flags.push(
        flag(
          {
            section,
            sentence: stated.sentence,
            detail:
              truth !== undefined
                ? `Says ${WORDS[stated.count] ?? stated.count}, but the talk says ${WORDS[expected] ?? expected}.`
                : `Says ${WORDS[stated.count] ?? stated.count}, but ${earlier?.section} says ${WORDS[expected] ?? expected}.`,
            severity: "high",
          },
          "cross-format"
        )
      );
    }
  }
  return flags;
}
