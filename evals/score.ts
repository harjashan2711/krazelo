import { countXCharacters, LINKEDIN_FOLD, X_LIMIT } from "@/lib/format";
import type { Campaign } from "@/lib/types";
import { findBannedPhrases, verifyQuote } from "@/lib/verification";

/** The generated text of one run: the part of a campaign that gets scored. */
export type EvalOutput = Pick<Campaign, "thesis" | "hooks" | "thread" | "linkedin" | "clips" | "newsletter">;

export interface RunTimings {
  /** Milliseconds from the request until the first finished section arrived. */
  firstSectionMs: number | null;
  totalMs: number;
}

export interface TalkScore {
  /** How many of the five sections came back with text, out of 5. */
  sectionsPresent: number;
  threadPosts: number;
  threadCited: number;
  /** Posts over X's limit once numbered the way the studio numbers them. */
  threadOverLimit: number;
  clips: number;
  clipsVerified: number;
  clipsParaphrased: number;
  clipsNotFound: number;
  /** Quotes the server labelled Verified that do not hold up when checked against the full source text. */
  verifiedButNotInSource: number;
  bannedHits: number;
  bannedPhrases: string[];
  linkedinOpeningChars: number;
  /** The LinkedIn opening fits before the "see more" fold. */
  linkedinOpeningOk: boolean;
  newsletterHasSubject: boolean;
  firstSectionMs: number | null;
  totalMs: number;
}

/** Same measure the studio shows: the first two lines of the post, joined. */
export const linkedinOpening = (text: string) => text.split("\n").slice(0, 2).join(" ").length;

/**
 * `sourceText` is the full transcript as plain text. When it is given, every quote the server
 * called Verified is checked again independently, so the label itself is under test.
 */
export function scoreTalk(out: EvalOutput, timings: RunTimings, sourceText?: string): TalkScore {
  const total = out.thread.length;
  const numbered = out.thread.map((p, i) => (total > 1 ? `${i + 1}/${total} ${p.text}` : p.text));

  const everyText = [
    out.thesis,
    ...out.hooks.map((h) => h.hook),
    ...out.thread.map((p) => p.text),
    out.linkedin,
    ...out.clips.map((c) => c.headline),
    out.newsletter,
  ];
  const banned = [...new Set(everyText.flatMap((t) => findBannedPhrases(t)))];
  const bannedHits = everyText.reduce((n, t) => n + findBannedPhrases(t).length, 0);

  const opening = linkedinOpening(out.linkedin);
  const count = (v: string) => out.clips.filter((c) => c.verification === v).length;

  return {
    sectionsPresent: [
      out.thesis.trim() || out.hooks.length > 0,
      out.thread.length > 0,
      out.linkedin.trim(),
      out.clips.length > 0,
      out.newsletter.trim(),
    ].filter(Boolean).length,
    threadPosts: total,
    threadCited: out.thread.filter((p) => typeof p.sourceSec === "number").length,
    threadOverLimit: numbered.filter((t) => countXCharacters(t) > X_LIMIT).length,
    clips: out.clips.length,
    clipsVerified: count("Verified"),
    clipsParaphrased: count("Paraphrased"),
    clipsNotFound: count("Not found"),
    verifiedButNotInSource: sourceText
      ? out.clips.filter((c) => c.verification === "Verified" && verifyQuote(c.quote, sourceText) !== "Verified").length
      : 0,
    bannedHits,
    bannedPhrases: banned,
    linkedinOpeningChars: opening,
    linkedinOpeningOk: opening > 0 && opening <= LINKEDIN_FOLD - 10,
    newsletterHasSubject: /^subject:\s*\S/i.test(out.newsletter.trim()),
    firstSectionMs: timings.firstSectionMs,
    totalMs: timings.totalMs,
  };
}

export interface Aggregate {
  talks: number;
  /** Talks where all five sections came back. */
  complete: number;
  clipVerifiedRate: number;
  threadCitedRate: number;
  threadOverLimit: number;
  verifiedButNotInSource: number;
  bannedHits: number;
  linkedinOpeningOk: number;
  newsletterSubjects: number;
  medianFirstSectionMs: number | null;
  medianTotalMs: number;
}

const median = (values: number[]) => {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
};

const sum = (scores: TalkScore[], pick: (s: TalkScore) => number) => scores.reduce((n, s) => n + pick(s), 0);
const rate = (part: number, whole: number) => (whole === 0 ? 0 : part / whole);

export function aggregate(scores: TalkScore[]): Aggregate {
  return {
    talks: scores.length,
    complete: scores.filter((s) => s.sectionsPresent === 5).length,
    clipVerifiedRate: rate(sum(scores, (s) => s.clipsVerified), sum(scores, (s) => s.clips)),
    threadCitedRate: rate(sum(scores, (s) => s.threadCited), sum(scores, (s) => s.threadPosts)),
    threadOverLimit: sum(scores, (s) => s.threadOverLimit),
    verifiedButNotInSource: sum(scores, (s) => s.verifiedButNotInSource),
    bannedHits: sum(scores, (s) => s.bannedHits),
    linkedinOpeningOk: scores.filter((s) => s.linkedinOpeningOk).length,
    newsletterSubjects: scores.filter((s) => s.newsletterHasSubject).length,
    medianFirstSectionMs: median(scores.map((s) => s.firstSectionMs).filter((v): v is number => v !== null)),
    medianTotalMs: median(scores.map((s) => s.totalMs)) ?? 0,
  };
}

export interface TargetCheck {
  name: string;
  ok: boolean;
  actual: string;
  wanted: string;
}

/** The bar a run has to clear. These are the targets written in NEXT_PLAN.md. */
export function checkTargets(agg: Aggregate): TargetCheck[] {
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  return [
    { name: "Every talk returns all five sections", ok: agg.complete === agg.talks, actual: `${agg.complete}/${agg.talks}`, wanted: "all" },
    { name: "Clip quotes verified word for word", ok: agg.clipVerifiedRate >= 0.9, actual: pct(agg.clipVerifiedRate), wanted: "at least 90%" },
    { name: "Verified labels that fail an independent re-check", ok: agg.verifiedButNotInSource === 0, actual: String(agg.verifiedButNotInSource), wanted: "0" },
    { name: "Thread posts that cite a second", ok: agg.threadCitedRate >= 0.9, actual: pct(agg.threadCitedRate), wanted: "at least 90%" },
    { name: "Posts over the X limit", ok: agg.threadOverLimit === 0, actual: String(agg.threadOverLimit), wanted: "0" },
    { name: "Machine phrases in a first draft", ok: agg.bannedHits === 0, actual: String(agg.bannedHits), wanted: "0" },
    { name: "LinkedIn openings that fit before the fold", ok: agg.linkedinOpeningOk === agg.talks, actual: `${agg.linkedinOpeningOk}/${agg.talks}`, wanted: "all" },
    { name: "Newsletters with a subject line", ok: agg.newsletterSubjects === agg.talks, actual: `${agg.newsletterSubjects}/${agg.talks}`, wanted: "all" },
  ];
}

/** Plain-language lines describing how this run moved against an earlier one. */
export function compareRuns(before: Aggregate, after: Aggregate): string[] {
  const lines: string[] = [];
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  const note = (label: string, a: string, b: string, better: boolean | null) => {
    if (a === b) return;
    lines.push(`${better === null ? "~" : better ? "+" : "-"} ${label}: ${a} -> ${b}`);
  };
  note("clip quotes verified", pct(before.clipVerifiedRate), pct(after.clipVerifiedRate), after.clipVerifiedRate > before.clipVerifiedRate);
  note("thread posts citing a second", pct(before.threadCitedRate), pct(after.threadCitedRate), after.threadCitedRate > before.threadCitedRate);
  note("verified labels failing a re-check", String(before.verifiedButNotInSource ?? 0), String(after.verifiedButNotInSource), after.verifiedButNotInSource < (before.verifiedButNotInSource ?? 0));
  note("posts over the X limit", String(before.threadOverLimit), String(after.threadOverLimit), after.threadOverLimit < before.threadOverLimit);
  note("machine phrases", String(before.bannedHits), String(after.bannedHits), after.bannedHits < before.bannedHits);
  note("talks with all five sections", `${before.complete}/${before.talks}`, `${after.complete}/${after.talks}`, after.complete > before.complete);
  const seconds = (ms: number | null) => (ms === null ? "n/a" : `${(ms / 1000).toFixed(1)}s`);
  note("median time to first text", seconds(before.medianFirstSectionMs), seconds(after.medianFirstSectionMs), null);
  note("median total time", seconds(before.medianTotalMs), seconds(after.medianTotalMs), null);
  return lines;
}
