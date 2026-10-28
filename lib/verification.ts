import type { TranscriptSegment, Verification } from "./types";

// Phrases that make writing read as machine-made. Used both to steer the prompt and to
// flag finished text in the editor, so no extra model call is needed on the hot path.
export const BANNED_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\bin today['’]?s\b/i, label: "“In today’s…”" },
  { pattern: /\blet['’]?s dive in\b/i, label: "“Let’s dive in”" },
  { pattern: /\bgame[- ]changer\b/i, label: "“game-changer”" },
  {
    pattern: /\bit['’]?s not (?:just )?[^,.]{2,35},\s*it['’]?s\b/i,
    label: "“It’s not X, it’s Y”",
  },
  {
    pattern:
      /\b(?:delve|delving|tapestry|pivotal|underscore|underscores|unlock|unlocking|testament|beacon|symphony)\b/i,
    label: "stock AI vocabulary",
  },
  { pattern: /\bin a world where\b/i, label: "“In a world where…”" },
  { pattern: /\bhere['’]?s the kicker\b/i, label: "“Here’s the kicker”" },
];

export function findBannedPhrases(text: string): string[] {
  return BANNED_PATTERNS.filter(({ pattern }) => pattern.test(text)).map(
    ({ label }) => label
  );
}

export function containsBannedPattern(text: string): boolean {
  return BANNED_PATTERNS.some(({ pattern }) => pattern.test(text));
}

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// How much of a quote must be the speaker's own words, in order, for it to be called their words.
const VERIFIED_SHARE = 0.9;
// Shorter than this, a near match proves little: a short quote has to match whole.
const MIN_WORDS_FOR_NEAR_MATCH = 6;

/** The longest stretch of the quote that appears unbroken in the transcript, in words. */
function longestRun(quote: string[], corpus: string[]): number {
  let best = 0;
  let previous = new Array<number>(quote.length + 1).fill(0);
  for (const word of corpus) {
    const row = new Array<number>(quote.length + 1).fill(0);
    for (let i = 1; i <= quote.length; i++) {
      if (quote[i - 1] === word) {
        row[i] = previous[i - 1] + 1;
        if (row[i] > best) best = row[i];
      }
    }
    previous = row;
  }
  return best;
}

/** Best word-for-word agreement between the quote and an equally long stretch of the transcript. */
function bestAlignedShare(quote: string[], corpus: string[], positions: Map<string, number[]>): number {
  let best = 0;
  // Any of the first few words can anchor the stretch, so a changed first word does not hide a match.
  for (let offset = 0; offset < Math.min(3, quote.length); offset++) {
    for (const at of positions.get(quote[offset]) ?? []) {
      const start = at - offset;
      if (start < 0 || start + quote.length > corpus.length) continue;
      let same = 0;
      for (let i = 0; i < quote.length; i++) if (corpus[start + i] === quote[i]) same++;
      if (same > best) best = same;
    }
  }
  return best / quote.length;
}

/**
 * Compare a quote the model claims is verbatim against the real transcript. "Verified" means nearly
 * all of it is the speaker's words in order; a quote with one real sentence and an invented tail is
 * only "Paraphrased".
 */
export function verifyQuote(quote: string, transcript: string): Verification {
  const normQuote = normalize(quote);
  const normCorpus = normalize(transcript);
  if (!normQuote || !normCorpus) return "Not found";
  if (normCorpus.includes(normQuote)) return "Verified";

  const allWords = normQuote.split(" ");
  const corpusWords = normCorpus.split(" ");
  const run = longestRun(allWords, corpusWords);

  if (allWords.length >= MIN_WORDS_FOR_NEAR_MATCH) {
    if (run / allWords.length >= VERIFIED_SHARE) return "Verified";
    const positions = new Map<string, number[]>();
    corpusWords.forEach((w, i) => {
      const list = positions.get(w);
      if (list) list.push(i);
      else positions.set(w, [i]);
    });
    if (bestAlignedShare(allWords, corpusWords, positions) >= VERIFIED_SHARE) return "Verified";
  }

  // A real five-word run is still evidence the speaker said something like this.
  if (run >= 5) return "Paraphrased";

  const words = allWords.filter((w) => w.length > 2);
  if (words.length === 0) return "Not found";

  const corpus = new Set(corpusWords);
  const overlap = words.filter((w) => corpus.has(w)).length / words.length;
  return overlap >= 0.62 ? "Paraphrased" : "Not found";
}

/** Snap a model-guessed second to the nearest real transcript timestamp. */
export function snapToSegment(
  targetSec: number | undefined,
  segments: TranscriptSegment[]
): number | undefined {
  if (typeof targetSec !== "number" || Number.isNaN(targetSec)) return undefined;
  if (segments.length === 0) return undefined;
  if (segments.length === 1 && segments[0].sec === 0) return undefined;

  // Segments are sorted by time, so a binary search finds the nearest one.
  let lo = 0;
  let hi = segments.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (segments[mid].sec < targetSec) lo = mid + 1;
    else hi = mid;
  }
  const after = segments[lo].sec;
  const before = lo > 0 ? segments[lo - 1].sec : after;
  return Math.abs(targetSec - before) <= Math.abs(after - targetSec) ? before : after;
}

/** Find the segment whose time is closest to `sec`, for hover excerpts. */
export function nearestSegment(
  sec: number,
  segments: TranscriptSegment[]
): TranscriptSegment | null {
  if (segments.length === 0) return null;
  const snapped = snapToSegment(sec, segments);
  if (snapped === undefined) return segments[0];
  return segments.find((s) => s.sec === snapped) ?? segments[0];
}
