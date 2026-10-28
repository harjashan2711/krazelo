// The checks that follow the problems found in review: a speaker's story told as the poster's own,
// claims the talk does not make, miscounted lists, lost acronym casing, and posts that read like
// definitions or orders. Everything here is pure, so recorded outputs can be scored with no API call
// and two prompt versions compared before and after.

import { checkClaims, indexCorpus } from "@/lib/claims";
import { isSetupLine } from "@/lib/clip-score";
import { checkAcrossFormats, checkListCounts } from "@/lib/consistency";
import { findPovLeaks } from "@/lib/perspective";
import { findTimestampMentions } from "@/lib/timestamps";
import { recoverTerms, type Glossary } from "@/lib/terms";
import type { Perspective } from "@/lib/types";
import { newsletterBody, type EvalOutput } from "./score";

export interface IssueMeta {
  perspective: Perspective;
  /** The spellings that must survive, lowercase word to exact word. Recovered from the transcript when absent. */
  terms?: Glossary;
  title?: string;
  /** The speaker's name, which the transcript may never say. */
  speaker?: string;
}

export interface IssueScore {
  /** Sentences that tell the speaker's own story as the poster's (someone else's videos only). */
  povLeaks: number;
  /** Serious claim flags: numbers, sources, names and statements about the reader the talk does not back. */
  unsupportedClaims: number;
  authorityWithoutSupport: number;
  readerClaims: number;
  listMismatches: number;
  crossFormatMismatches: number;
  /** Mentions of a time marker in post text ("At 25 seconds…"). */
  timestampLeaks: number;
  /** Expected terms written in the wrong case. */
  acronymCaseLost: number;
  /** Share of LinkedIn lines that read as a definition ("Term: it means…"). */
  linkedinDefinitionShare: number;
  linkedinAvgLineChars: number;
  newsletterImperatives: number;
  newsletterSubjectSpecific: boolean;
  /** Share of clips that open on an announcement instead of a moment. */
  clipSetupShare: number;
}

type NumericIssue = Exclude<keyof IssueScore, "newsletterSubjectSpecific">;

const DEFINITION_LINE = /^[A-Z][\w' -]{1,32}(?::| - | – )\s+\S|^[A-Z][\w' -]{1,24}\s(?:is|means|refers to)\s(?:a|an|the|when|how|your)\b/;
const IMPERATIVE = /\byou\s+(?:must|should|need to|have to|ought to)\b/gi;
const NUMBER_WORD = /\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/i;

/** A subject names something: a number, a name, or a tension, not just a topic. */
export function subjectIsSpecific(subject: string): boolean {
  const words = subject.trim().split(/\s+/).filter(Boolean);
  if (words.length < 4) return false;
  return /\d/.test(subject) || NUMBER_WORD.test(subject) || words.slice(1).some((w) => /^[A-Z]/.test(w)) || /[:?]/.test(subject);
}

export function scoreIssues(out: EvalOutput, transcript: string, meta: IssueMeta): IssueScore {
  const index = indexCorpus(transcript, `${meta.title ?? ""} ${meta.speaker ?? ""}`);
  const hooks = out.hooks.map((h) => h.hook);
  const posts = out.thread.map((p) => p.text);
  const newsletter = newsletterBody(out.newsletter);
  const texts = [...hooks, ...posts, out.linkedin, newsletter];

  const claims = texts.flatMap((t) => checkClaims(t, transcript, { index })).filter((f) => f.severity === "high");
  const lists = [...posts, ...hooks, out.linkedin, newsletter].flatMap((t) => checkListCounts(t, "linkedin"));
  const across = checkAcrossFormats(
    [
      { section: "thread", text: posts.join("\n") },
      { section: "linkedin", text: out.linkedin },
      { section: "newsletter", text: newsletter },
    ],
    transcript
  );

  const terms = meta.terms ?? recoverTerms(transcript);
  const acronymCaseLost = Object.entries(terms).reduce((n, [lower, exact]) => {
    const found = texts.join("\n").match(new RegExp(`(?<![\\p{L}\\p{N}])${lower}(?![\\p{L}\\p{N}])`, "giu")) ?? [];
    return n + found.filter((w) => w !== exact).length;
  }, 0);

  const lines = out.linkedin.split("\n").map((l) => l.trim()).filter(Boolean);
  const subject = /^subject:\s*(.*)$/im.exec(out.newsletter)?.[1] ?? "";
  const povLeaks = meta.perspective === "other" ? texts.reduce((n, t) => n + findPovLeaks(t, transcript).length, 0) : 0;

  return {
    povLeaks,
    unsupportedClaims: claims.length,
    authorityWithoutSupport: claims.filter((f) => f.reason === "authority").length,
    readerClaims: claims.filter((f) => f.reason === "reader").length,
    listMismatches: lists.length,
    crossFormatMismatches: across.length,
    acronymCaseLost,
    timestampLeaks: texts.reduce((n, t) => n + findTimestampMentions(t, transcript).length, 0),
    linkedinDefinitionShare: lines.length ? lines.filter((l) => DEFINITION_LINE.test(l)).length / lines.length : 0,
    linkedinAvgLineChars: lines.length ? Math.round(lines.reduce((n, l) => n + l.length, 0) / lines.length) : 0,
    newsletterImperatives: (newsletter.match(IMPERATIVE) ?? []).length,
    newsletterSubjectSpecific: subjectIsSpecific(subject),
    clipSetupShare: out.clips.length ? out.clips.filter((c) => isSetupLine(c.quote)).length / out.clips.length : 0,
  };
}

/** The numbers worth comparing run to run, summed over talks. Lower is better for all of them. */
export function aggregateIssues(scores: IssueScore[]): Record<NumericIssue | "subjectsNotSpecific", number> {
  const keys: NumericIssue[] = [
    "povLeaks",
    "unsupportedClaims",
    "authorityWithoutSupport",
    "readerClaims",
    "listMismatches",
    "crossFormatMismatches",
    "acronymCaseLost",
    "timestampLeaks",
    "linkedinDefinitionShare",
    "linkedinAvgLineChars",
    "newsletterImperatives",
    "clipSetupShare",
  ];
  const mean = new Set<NumericIssue>(["linkedinDefinitionShare", "linkedinAvgLineChars", "clipSetupShare"]);
  const out = {} as Record<NumericIssue | "subjectsNotSpecific", number>;
  for (const key of keys) {
    const total = scores.reduce((n, s) => n + s[key], 0);
    out[key] = mean.has(key) ? Math.round((total / Math.max(1, scores.length)) * 100) / 100 : total;
  }
  out.subjectsNotSpecific = scores.filter((s) => !s.newsletterSubjectSpecific).length;
  return out;
}

/** "+" for better, "-" for worse. Lower is better for every issue except line length, which is informational. */
export function compareIssues(before: Record<string, number>, after: Record<string, number>): string[] {
  const lines: string[] = [];
  for (const key of Object.keys(after)) {
    const a = before[key];
    const b = after[key];
    if (a === undefined || a === b) continue;
    const mark = key === "linkedinAvgLineChars" ? "~" : b < a ? "+" : "-";
    lines.push(`${mark} ${key}: ${a} -> ${b}`);
  }
  return lines;
}
