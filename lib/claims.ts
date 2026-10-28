// Claim check. Clip quotes are verified against the transcript; everything else the model writes was
// not. This looks at each sentence of a post for the things a reader would take as fact (numbers,
// sources, names, statements about the reader) and asks whether the transcript supports it.
//
// It is deliberately cheap and deterministic: it runs on the server over the full transcript the
// moment a section is finished, with no model call. It catches the common slips and says so; it is
// not a fact-checker.

import { numberToWords } from "./number-words";
import { findTimestampMentions } from "./timestamps";
import type { TextFlag } from "./types";

const STOPWORDS = new Set(
  (
    "about above after again against also because been before being below between both could does doing down during each " +
    "from further have having here into just like more most much only other over same should some such than that their " +
    "them then there these they this those through under until very want were what when where which while will with would " +
    "your yours you're it's that's don't can't won't isn't aren't there's here's really actually simply thing things " +
    "know make made many even every still once ever never always"
  ).split(" ")
);

const WINDOW_WORDS = 60;
// "Research shows X": X follows the source closely, and sometimes leads into it.
const AUTHORITY_BEFORE = 12;
const AUTHORITY_AFTER = 30;

/** Lowercase letters and digits only, one space between words. */
const tokens = (text: string) =>
  text
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

/** A light stem so "voices", "voiced" and "voice" count as one word. */
function stem(word: string): string {
  if (word.length > 6 && word.endsWith("ing")) return word.slice(0, -3);
  if (word.length > 5 && word.endsWith("ed")) return word.slice(0, -2);
  if (word.length > 5 && word.endsWith("es")) return word.slice(0, -2);
  if (word.length > 4 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

const contentStems = (text: string) =>
  [...new Set(tokens(text).filter((w) => w.length > 3 && !STOPWORDS.has(w)).map(stem))];

/** The transcript indexed once, so each sentence is checked without rescanning it. */
export interface CorpusIndex {
  words: string[];
  positions: Map<string, number[]>;
  /** The transcript as tokens joined by single spaces, for phrase lookups. */
  flat: string;
  /** The same without "and", so "two hundred and fifty thousand" and "two hundred fifty thousand" match. */
  spoken: string;
  /** Capitalised words as they appear, for the unseen-name rule. */
  vocabulary: Set<string>;
}

export function indexCorpus(rawCorpus: string, extraVocabulary = ""): CorpusIndex {
  // "4,000" is one number, not "4" and "000".
  const corpus = rawCorpus.replace(/(?<=\d),(?=\d{3}\b)/g, "");
  const words = tokens(corpus).map(stem);
  const positions = new Map<string, number[]>();
  words.forEach((w, i) => {
    const list = positions.get(w);
    if (list) list.push(i);
    else positions.set(w, [i]);
  });
  const vocabulary = new Set(tokens(`${corpus} ${extraVocabulary}`));
  const flat = tokens(corpus).join(" ");
  return { words, positions, flat, spoken: flat.replace(/ and /g, " "), vocabulary };
}

/**
 * Share of a sentence's content words found together in one stretch of the transcript. A claim that
 * is a paraphrase keeps its nouns near each other; an invented one does not.
 */
export function support(sentence: string, index: CorpusIndex): number {
  const wanted = contentStems(sentence);
  if (wanted.length === 0) return 1;
  const hits: Array<[number, number]> = [];
  wanted.forEach((w, k) => {
    for (const pos of index.positions.get(w) ?? []) hits.push([pos, k]);
  });
  hits.sort((a, b) => a[0] - b[0]);

  let best = 0;
  let left = 0;
  const inWindow = new Map<number, number>();
  for (let right = 0; right < hits.length; right++) {
    inWindow.set(hits[right][1], (inWindow.get(hits[right][1]) ?? 0) + 1);
    while (hits[right][0] - hits[left][0] > WINDOW_WORDS) {
      const k = hits[left][1];
      const n = (inWindow.get(k) ?? 1) - 1;
      if (n <= 0) inWindow.delete(k);
      else inWindow.set(k, n);
      left++;
    }
    best = Math.max(best, inWindow.size);
  }
  return best / wanted.length;
}

/**
 * The stretches of the transcript that come closest to a sentence, in the order they were said. They
 * are what a rewrite is allowed to rely on. Caption lines are short, so they are read in runs of six.
 */
export function topPassages(sentence: string, lines: string[], count = 3): string[] {
  const wanted = new Set(contentStems(sentence));
  if (wanted.size === 0) return [];
  const RUN = 6;
  const scored: Array<{ at: number; score: number; text: string }> = [];
  for (let at = 0; at < lines.length; at += RUN / 2) {
    const text = lines.slice(at, at + RUN).join(" ");
    const have = new Set(contentStems(text));
    let score = 0;
    for (const w of wanted) if (have.has(w)) score++;
    if (score > 0) scored.push({ at, score, text });
  }
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .sort((a, b) => a.at - b.at)
    .map((p) => p.text);
}

// --- Sentences ---------------------------------------------------------------------------

/** The sentences of a post, without list markers or the "Subject:" label. */
export function splitSentences(text: string): string[] {
  // "Dr. King" is one name, not the end of a sentence.
  const guarded = text.replace(/\b(Dr|Mr|Mrs|Ms|Prof|St|vs|etc)\.\s/g, "$1\u0001 ");
  return guarded
    .split(/\n+|(?<=[.!?])\s+(?=[A-Z“"'(\d])/)
    .map((s) => s.replace(/\u0001/g, ".")
      .replace(/^\s*(?:[-•*]\s+|\d+[.)]\s+|\d+\/\d+\s+)/, "").replace(/^Subject:\s*/i, "").trim())
    .filter((s) => s.split(/\s+/).length >= 3);
}

// --- Rules ---------------------------------------------------------------------------------

const SMALL_NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

const NUMERAL = /\$?\d[\d,]*(?:\.\d+)?\s?(?:%|percent|million|billion|thousand|k\b)?/gi;
const YEAR = /^(?:1[5-9]|20)\d\d$/;


function numberInCorpus(raw: string, index: CorpusIndex): boolean {
  const scale = /million|billion|thousand|k$/i.exec(raw)?.[0].toLowerCase();
  const digits = raw.replace(/[$,%\s]|percent|million|billion|thousand|k$/gi, "");
  const value = Number(digits);
  if (!digits || Number.isNaN(value)) return true;

  const written = new RegExp(`(?:^| )${digits.replace(".", " ")}(?: |$)`);
  if (written.test(index.flat)) return true;
  if (!Number.isInteger(value)) return false;

  const spoken = numberToWords(value);
  const phrase = scale ? `${spoken} ${scale === "k" ? "thousand" : scale}` : spoken;
  if (index.spoken.includes(phrase.replace(/ and /g, " "))) return true;
  return value < SMALL_NUMBERS.length && index.positions.has(SMALL_NUMBERS[value]);
}

const AUTHORITY =
  /\b(?:research(?:ers)?|stud(?:y|ies)|scientists?|science|experts?|psychologists?|neuroscientists?|surveys?|evidence|data|statistics)\b[^.!?]{0,30}\b(?:show|shows|showed|says?|suggest|suggests|found|finds|prove|proves|reveal|reveals|confirm|confirms)\b|\baccording to\b|\b(?:it(?:'s| is) (?:been )?(?:scientifically )?proven)\b|\bstud(?:y|ies) (?:show|found|suggest)/i;
const AUTHORITY_WORDS = ["research", "study", "studies", "scientist", "science", "expert", "psychologist", "neuroscientist", "survey", "evidence", "data", "statistic", "according"];

const READER_CLAIM = /\byou(?:'re| are)\s+(?:probably|likely|almost certainly|definitely|currently|most likely)\b|\byou(?:'re| are)\b[^.!?]{0,30}\bright now\b|\bright now\b[^.!?]{0,30}\byou(?:'re| are)\b/i;

const SWEEPING = /\b(?:our brains?|human brains?|we all|all of us|everyone|everybody|nobody|no one|instinctive(?:ly)?|scientifically|every single)\b/i;

const NOT_NAMES = new Set(
  "I I'm I'll I've I'd January February March April May June July August September October November December Monday Tuesday Wednesday Thursday Friday Saturday Sunday English".split(" ")
);

/** Capitalised words in the middle of a sentence that the transcript and title never mention. */
function unseenNames(sentence: string, index: CorpusIndex, known: Set<string>): string[] {
  const found: string[] = [];
  const words = sentence.split(/\s+/);
  // A headline or subject line capitalises ordinary words; those are not names.
  if (words.length >= 3 && words.filter((w) => /^[A-Z0-9]/.test(w)).length / words.length >= 0.6) return found;
  words.forEach((raw, i) => {
    const word = raw.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, "");
    if (i === 0 || word.length < 3 || NOT_NAMES.has(word) || !/^[A-Z][a-z]+$/.test(word)) return;
    // The first word after a sentence break inside the text is capitalised for grammar, not as a name.
    if (/[.!?:]$/.test(words[i - 1])) return;
    const lower = word.toLowerCase().replace(/[’']/g, "");
    if (!known.has(lower) && !index.vocabulary.has(lower) && !index.positions.has(stem(word.toLowerCase()))) {
      found.push(word);
    }
  });
  return found;
}

/** Whether an authority word is used in the transcript close to what the sentence says. */
function authorityHasSupport(sentence: string, index: CorpusIndex): "none" | "elsewhere" | "ok" {
  const claim = contentStems(sentence.replace(AUTHORITY, " ")).filter((w) => !AUTHORITY_WORDS.includes(w));
  let anywhere = false;
  for (const word of AUTHORITY_WORDS) {
    for (const pos of index.positions.get(stem(word)) ?? index.positions.get(word) ?? []) {
      anywhere = true;
      if (claim.length === 0) return "ok";
      const near = new Set(index.words.slice(Math.max(0, pos - AUTHORITY_BEFORE), pos + AUTHORITY_AFTER));
      if (claim.filter((c) => near.has(c)).length / claim.length >= 0.4) return "ok";
    }
  }
  return anywhere ? "elsewhere" : "none";
}

export interface CheckOptions {
  /** The video title, so a name in it is not called unseen. */
  title?: string;
  /** A pre-built index, when many texts are checked against the same transcript. */
  index?: CorpusIndex;
  /** The speaker's name, so "according to Dana" is read as attribution and not as a cited source. */
  speaker?: string;
}

/** One flag per sentence at most, with the most serious reason first. */
export function checkClaims(text: string, corpus: string, options: CheckOptions = {}): Array<Omit<TextFlag, "section" | "index">> {
  const index = options.index ?? indexCorpus(corpus, options.title ?? "");
  const flags: Array<Omit<TextFlag, "section" | "index">> = [];
  // The speaker may never say their own name in the talk; the person who named them has.
  const knownNames = new Set(tokens(options.speaker ?? ""));
  const speaker = options.speaker?.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Attributed commentary says "according to the speaker". That is who said it, not a study.
  const attribution = new RegExp(String.raw`\baccording to (?:the speaker|him|her|them${speaker ? `|${speaker}` : ""})\b`, "gi");

  for (const sentence of splitSentences(text)) {
    const found: Array<{ reason: TextFlag["reason"]; detail: string; severity: TextFlag["severity"] }> = [];
    const covered = support(sentence, index);

    // "At 25 seconds…" turns a time marker into a claim. Say that, instead of calling 25 an invented number.
    const stamps = findTimestampMentions(sentence, corpus);
    if (stamps.length > 0) {
      found.push({
        reason: "timestamp",
        detail: `“${stamps[0]}” is a place in the video, not something the speaker said.`,
        severity: "high",
      });
    }

    // Numbers the transcript never states.
    for (const m of stamps.length > 0 ? [] : sentence.matchAll(NUMERAL)) {
      const raw = m[0].trim();
      // "19th" and "17th" are spoken as words and checked as dates, not figures.
      if (/^(?:st|nd|rd|th)\b/i.test(sentence.slice((m.index ?? 0) + m[0].length))) continue;
      if (!/\d/.test(raw) || YEAR.test(raw.replace(/\D/g, "")) || numberInCorpus(raw, index)) continue;
      const small = Number(raw.replace(/[^\d.]/g, "")) <= 10 && !/[%$]|percent|million|billion|thousand/i.test(raw);
      found.push({
        reason: "number",
        detail: `“${raw}” is not a figure the speaker gave.`,
        severity: small && covered >= 0.6 ? "low" : "high",
      });
      break;
    }

    // "Research shows…" with nothing in the talk behind it, or behind something else.
    const unattributed = sentence.replace(attribution, " ");
    if (AUTHORITY.test(unattributed)) {
      const state = authorityHasSupport(unattributed, index);
      if (state === "none") {
        found.push({ reason: "authority", detail: "The speaker did not cite research or a source.", severity: "high" });
      } else if (state === "elsewhere") {
        found.push({
          reason: "authority",
          detail: "The speaker cited research for a different point, not this one.",
          severity: "high",
        });
      }
    }

    if (READER_CLAIM.test(sentence) && covered < 0.7) {
      found.push({ reason: "reader", detail: "Says something about the reader that the speaker did not say.", severity: "high" });
    }

    const names = unseenNames(sentence, index, knownNames);
    if (names.length > 0) {
      found.push({ reason: "unseen-name", detail: `${names.join(", ")} ${names.length > 1 ? "are" : "is"} not in the talk.`, severity: "high" });
    }

    if (SWEEPING.test(sentence) && covered < 0.6) {
      found.push({ reason: "generalisation", detail: "A sweeping claim the speaker did not make.", severity: "low" });
    }

    if (found.length === 0 && contentStems(sentence).length >= 6 && covered < 0.2) {
      found.push({ reason: "low-support", detail: "Little of this appears in the talk.", severity: "low" });
    }

    if (found.length > 0) {
      found.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "high" ? -1 : 1));
      flags.push({ kind: "claim", sentence, ...found[0] });
    }
  }
  return flags;
}
