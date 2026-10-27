import { describe, expect, it } from "vitest";
import { aggregate, checkTargets, compareRuns, linkedinOpening, scoreTalk, type EvalOutput } from "@/evals/score";

const good = (): EvalOutput => ({
  thesis: "Setup is the product.",
  hooks: [{ angle: "Number", hook: "Fourteen days became three." }],
  thread: [
    { text: "Fourteen days to a first report.", sourceSec: 22 },
    { text: "Then we deleted the wizard.", sourceSec: 75 },
  ],
  linkedin: "Our median customer waited 14 days.\nWe called that normal.\n\nThen we looked.",
  clips: [
    { startSec: 301, timestamp: "5:01", headline: "What we got wrong", quote: "They want to see the result first.", verification: "Verified" },
    { startSec: 410, timestamp: "6:50", headline: "One email", quote: "The seven emails never cracked five.", verification: "Verified" },
  ],
  newsletter: "Subject: The wizard we deleted\n\nBody.",
});

const timings = { firstSectionMs: 3200, totalMs: 18000 };

describe("scoreTalk", () => {
  it("scores a clean run as clean", () => {
    const s = scoreTalk(good(), timings);
    expect(s.sectionsPresent).toBe(5);
    expect(s.threadCited).toBe(2);
    expect(s.threadOverLimit).toBe(0);
    expect(s.clipsVerified).toBe(2);
    expect(s.bannedHits).toBe(0);
    expect(s.linkedinOpeningOk).toBe(true);
    expect(s.newsletterHasSubject).toBe(true);
  });

  it("counts a post that is over the limit only once it is numbered", () => {
    const out = good();
    // 278 characters fits alone, but "1/2 " pushes it past 280.
    out.thread[0].text = "x".repeat(278);
    expect(scoreTalk(out, timings).threadOverLimit).toBe(1);
  });

  it("finds machine phrases anywhere, and lists each one once", () => {
    const out = good();
    out.thread[1].text = "This is a game-changer.";
    out.newsletter = "Subject: A game-changer\n\nLet's dive in.";
    const s = scoreTalk(out, timings);
    expect(s.bannedHits).toBe(3);
    expect(s.bannedPhrases).toHaveLength(2);
  });

  it("flags a LinkedIn opening that runs past the fold", () => {
    const out = good();
    out.linkedin = "word ".repeat(60);
    const s = scoreTalk(out, timings);
    expect(s.linkedinOpeningOk).toBe(false);
    expect(s.linkedinOpeningChars).toBe(linkedinOpening(out.linkedin));
  });

  it("counts missing sections and unverified quotes", () => {
    const out = good();
    out.newsletter = "";
    out.clips[1].verification = "Not found";
    const s = scoreTalk(out, timings);
    expect(s.sectionsPresent).toBe(4);
    expect(s.clipsNotFound).toBe(1);
    expect(s.newsletterHasSubject).toBe(false);
  });
});

describe("independent re-check of Verified labels", () => {
  const source = "They want to see the result first. The seven emails never cracked five.";

  it("agrees when the quotes really are in the source", () => {
    expect(scoreTalk(good(), timings, source).verifiedButNotInSource).toBe(0);
  });

  it("catches a quote labelled Verified that is not in the source", () => {
    const out = good();
    out.clips[0].quote = "Revenue doubled every quarter after the redesign.";
    const score = scoreTalk(out, timings, source);
    expect(score.verifiedButNotInSource).toBe(1);
    expect(checkTargets(aggregate([score])).find((c) => c.name.startsWith("Verified labels"))?.ok).toBe(false);
  });

  it("does not check when there is no source text", () => {
    const out = good();
    out.clips[0].quote = "Anything at all.";
    expect(scoreTalk(out, timings).verifiedButNotInSource).toBe(0);
  });
});

describe("aggregate and targets", () => {
  it("passes every target for clean runs", () => {
    const agg = aggregate([scoreTalk(good(), timings), scoreTalk(good(), { firstSectionMs: 5000, totalMs: 22000 })]);
    expect(agg.clipVerifiedRate).toBe(1);
    expect(agg.medianTotalMs).toBe(20000);
    expect(checkTargets(agg).every((c) => c.ok)).toBe(true);
  });

  it("fails the targets that a weak run misses", () => {
    const weak = good();
    weak.clips[0].verification = "Paraphrased";
    weak.clips[1].verification = "Not found";
    const agg = aggregate([scoreTalk(weak, timings)]);
    const failed = checkTargets(agg).filter((c) => !c.ok).map((c) => c.name);
    expect(failed).toContain("Clip quotes verified word for word");
  });

  it("handles a run with no clips without dividing by zero", () => {
    const out = good();
    out.clips = [];
    expect(aggregate([scoreTalk(out, timings)]).clipVerifiedRate).toBe(0);
  });
});

describe("compareRuns", () => {
  it("describes what moved, and stays quiet about what did not", () => {
    const before = aggregate([scoreTalk(good(), timings)]);
    const worse = good();
    worse.clips[1].verification = "Not found";
    const after = aggregate([scoreTalk(worse, { firstSectionMs: 3200, totalMs: 30000 })]);
    const lines = compareRuns(before, after);
    expect(lines.some((l) => l.startsWith("- clip quotes verified: 100% -> 50%"))).toBe(true);
    expect(lines.some((l) => l.includes("median total time"))).toBe(true);
    expect(lines.some((l) => l.includes("posts over the X limit"))).toBe(false);
  });
});
