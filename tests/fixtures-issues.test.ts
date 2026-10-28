import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { aggregateIssues, compareIssues, scoreIssues, subjectIsSpecific } from "@/evals/issues";
import type { EvalOutput } from "@/evals/score";
import { parsePastedTranscript, plainText } from "@/lib/transcript";
import type { Perspective } from "@/lib/types";

// Recorded outputs scored with no API call. "bad" reproduces the failures found in review; "good" is
// the same posts without them. If a prompt change cannot make a real run score like "good", it has not helped.

const ROOT = "evals/fixtures";

interface Meta {
  perspective: Perspective;
  title: string;
  speaker: string;
  terms: Record<string, string>;
}

const load = (id: string, label: string) => {
  const dir = `${ROOT}/${id}`;
  const meta = JSON.parse(readFileSync(`${dir}/meta.json`, "utf8")) as Meta;
  const transcript = plainText(parsePastedTranscript(readFileSync(`${dir}/transcript.txt`, "utf8")).segments);
  const out = JSON.parse(readFileSync(`${dir}/outputs/${label}.json`, "utf8")) as EvalOutput;
  return { score: scoreIssues(out, transcript, meta), meta };
};

const fixtures = readdirSync(ROOT, { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(`${ROOT}/${d.name}/outputs`));

describe.each(fixtures.map((d) => d.name))("fixture %s", (id) => {
  it("scores the recorded failures on each issue they were built for", () => {
    const { score } = load(id, "bad");
    expect(score.povLeaks, "speaker's story as the poster's own").toBeGreaterThanOrEqual(3);
    expect(score.authorityWithoutSupport, "research attached to the wrong point").toBeGreaterThanOrEqual(1);
    expect(score.unsupportedClaims, "invented claims").toBeGreaterThanOrEqual(2);
    expect(score.listMismatches, "seven promised, six listed").toBeGreaterThanOrEqual(1);
    expect(score.acronymCaseLost, "CALM written as calm").toBeGreaterThanOrEqual(2);
    expect(score.timestampLeaks, "At 25 seconds…").toBeGreaterThanOrEqual(1);
    expect(score.newsletterImperatives, "you must / you should").toBeGreaterThanOrEqual(3);
    expect(score.newsletterSubjectSpecific).toBe(false);
    expect(score.clipSetupShare, "a setup line picked as a clip").toBeGreaterThan(0);
  });

  it("scores the clean version clean", () => {
    const { score } = load(id, "good");
    expect(score).toMatchObject({
      povLeaks: 0,
      unsupportedClaims: 0,
      authorityWithoutSupport: 0,
      readerClaims: 0,
      listMismatches: 0,
      crossFormatMismatches: 0,
      acronymCaseLost: 0,
      timestampLeaks: 0,
      newsletterImperatives: 0,
      newsletterSubjectSpecific: true,
      clipSetupShare: 0,
    });
  });
});

describe("comparing two runs", () => {
  it("marks fewer issues as better and more as worse", () => {
    const before = aggregateIssues([load("voice-talk", "bad").score]);
    const after = aggregateIssues([load("voice-talk", "good").score]);
    const lines = compareIssues(before, after);
    expect(lines.some((l) => l.startsWith("+ povLeaks"))).toBe(true);
    expect(compareIssues(after, before).some((l) => l.startsWith("- povLeaks"))).toBe(true);
    expect(compareIssues(before, before)).toEqual([]);
  });

  it("calls a topic-only subject generic and a named one specific", () => {
    expect(subjectIsSpecific("Voice tips")).toBe(false);
    expect(subjectIsSpecific("Weekly update for you")).toBe(false);
    expect(subjectIsSpecific("Seven slips, and the four-letter fix")).toBe(true);
    expect(subjectIsSpecific("Why Dana Okafor hums at red lights")).toBe(true);
  });
});
