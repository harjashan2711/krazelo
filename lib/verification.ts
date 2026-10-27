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

/** Compare a quote the model claims is verbatim against the real transcript. */
export function verifyQuote(quote: string, transcript: string): Verification {
  const normQuote = normalize(quote);
  const normCorpus = normalize(transcript);
  if (!normQuote || !normCorpus) return "Not found";
  if (normCorpus.includes(normQuote)) return "Verified";

  // A 5-word run found verbatim counts as a near-exact match. The run must be
  // contiguous in the quote, so short words are kept here.
  const allWords = normQuote.split(" ");
  for (let i = 0; i <= allWords.length - 5; i++) {
    if (normCorpus.includes(allWords.slice(i, i + 5).join(" "))) return "Verified";
  }

  const words = allWords.filter((w) => w.length > 2);
  if (words.length === 0) return "Not found";

  const corpus = new Set(normCorpus.split(" "));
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
