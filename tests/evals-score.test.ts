import { describe, expect, it } from "vitest";
import {
  aggregate,
  checkTargets,
  compareRuns,
  countNumberIssues,
  linkedinOpening,
  newsletterBody,
  scoreTalk,
  type EvalOutput,
} from "@/evals/score";

const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(" ");

const good = (): EvalOutput => ({
  thesis: "Setup is the product.",
  hooks: [{ angle: "Number", hook: "Fourteen days became three." }],
  thread: [
    { text: "Our median customer waited 14 days for a first report. We called that normal for enterprise software. It was a choice we had never looked at.", sourceSec: 22 },
    { text: "Then Dana in support pulled the tickets. Sixty percent were about the same three setup steps. We had been answering one question for a year, and nobody had counted.", sourceSec: 75 },
  ],
  linkedin: [
    "Our median customer waited 14 days.",
    "We called that normal.",
    "Then Dana pulled the support tickets.",
    "Sixty percent were about the same three setup steps.",
    "So we deleted the setup wizard and loaded sample data into every new account.",
    "Activation went from 19% to 44% in six weeks.",
    "Which step in your product do you keep explaining instead of removing?",
  ].join("\n\n"),
  clips: [
    { startSec: 301, timestamp: "5:01", headline: "What we got wrong", quote: "They want to see the result first.", verification: "Verified" },
    { startSec: 410, timestamp: "6:50", headline: "One email", quote: "The seven emails never cracked five.", verification: "Verified" },
  ],
  newsletter: `Subject: The wizard we deleted\n\n${words(70)}\n\n${words(70)}\n\n${words(40)}\n\n- Count the questions your support team answers twice.\n- Show the result before you ask for setup.\n- Measure time to first value.`,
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
    expect(s.linkedinEngagementBait).toBe(false);
    expect(s.numberFormatIssues).toBe(0);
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

describe("craft measures", () => {
  it("measures the hook and the average length of a thread", () => {
    const s = scoreTalk(good(), timings);
    expect(s.threadHookChars).toBe(good().thread[0].text.length);
    expect(s.threadMeanChars).toBeGreaterThan(150);
  });

  it("counts LinkedIn paragraphs and finds the longest", () => {
    const s = scoreTalk(good(), timings);
    expect(s.linkedinParagraphs).toBe(7);
    expect(s.linkedinLongestParagraph).toBe(77);
    const wall = good();
    wall.linkedin = "One long block. ".repeat(60);
    expect(scoreTalk(wall, timings).linkedinParagraphs).toBe(1);
  });

  it("flags a generic engagement-bait closing but not a specific question", () => {
    const bait = good();
    bait.linkedin += "\n\nWhat do you think? Let me know in the comments.";
    expect(scoreTalk(bait, timings).linkedinEngagementBait).toBe(true);
    expect(scoreTalk(good(), timings).linkedinEngagementBait).toBe(false);
  });

  it("measures the newsletter body without the subject or bullets", () => {
    const body = newsletterBody(good().newsletter);
    expect(body).not.toContain("Subject");
    expect(body).not.toContain("- Count");
    const s = scoreTalk(good(), timings);
    expect(s.newsletterWords).toBe(180);
    expect(s.newsletterBodyParagraphs).toBe(3);
  });

  it("catches numbers written inconsistently, but not years or formatted amounts", () => {
    expect(countNumberIssues("He raised 50000 dollars")).toBe(2);
    expect(countNumberIssues("a 2 billion dollar company")).toBe(1);
    expect(countNumberIssues("He raised $50,000 in 2019 and 15% more")).toBe(0);
    expect(countNumberIssues("In 1984 and 2026")).toBe(0);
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

  it("fails the craft targets for flat output", () => {
    const flat = good();
    flat.thread = flat.thread.map((p) => ({ ...p, text: "Short fact." }));
    flat.linkedin = "A single dense paragraph. ".repeat(40);
    flat.newsletter = "Subject: Summary\n\nOne short paragraph of about ten words only here.";
    const failed = checkTargets(aggregate([scoreTalk(flat, timings)])).filter((c) => !c.ok).map((c) => c.name);
    expect(failed.some((n) => n.startsWith("Threads whose posts carry real content"))).toBe(true);
    expect(failed.some((n) => n.startsWith("LinkedIn posts built to skim"))).toBe(true);
    expect(failed.some((n) => n.startsWith("Newsletters of 150 to 300 words"))).toBe(true);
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
