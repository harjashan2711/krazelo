import { describe, expect, it } from "vitest";
import * as sample from "@/lib/mock-fixtures";
import { DEMO_QUOTES, SAMPLE_TRANSCRIPT, sampleClips } from "@/lib/mock-fixtures";
import { numberToWords } from "@/lib/number-words";
import { verifyQuote } from "@/lib/verification";

const corpus = SAMPLE_TRANSCRIPT.map((s) => s.text).join(" ");

describe("landing-page fixtures", () => {
  it("shows one verified, one paraphrased and one not-found quote", () => {
    expect(DEMO_QUOTES.map((q) => verifyQuote(q.quote, corpus))).toEqual([
      "Verified",
      "Paraphrased",
      "Not found",
    ]);
  });

  it("verifies every sample clip quote against the sample transcript", () => {
    for (const clip of sampleClips()) expect(clip.verification).toBe("Verified");
  });
});

describe("the sample talk tells one story", () => {
  const spoken = corpus.toLowerCase().replace(/-/g, " ");
  const formats: Record<string, string> = {
    title: sample.SAMPLE_TITLE,
    thesis: sample.SAMPLE_THESIS,
    hooks: sample.SAMPLE_HOOKS.map((h) => h.hook).join("\n"),
    thread: sample.SAMPLE_THREAD.map((p) => p.text).join("\n"),
    linkedin: sample.SAMPLE_LINKEDIN,
    newsletter: sample.SAMPLE_NEWSLETTER,
    clips: sampleClips().map((c) => `${c.headline}. ${c.quote}`).join("\n"),
    article: sample.SAMPLE_ARTICLE,
    youtube: sample.SAMPLE_YOUTUBE,
    captions: sample.SAMPLE_CAPTIONS,
  };

  it("every figure in every sample format is one the speaker says", () => {
    for (const [name, text] of Object.entries(formats)) {
      // Chapter times (2:44) are places in the video, not figures.
      for (const m of text.replace(/\b\d{1,2}:\d{2}\b/g, "").matchAll(/\b(\d+)(%?)/g)) {
        const words = numberToWords(Number(m[1]));
        const said = m[2] ? spoken.includes(`${words} percent`) : new RegExp(`\\b(${words}|${m[1]})\\b`).test(spoken);
        expect(said, `${name}: "${m[0]}"`).toBe(true);
      }
    }
  });

  it("says the reply rates and the ticket drop the posts quote", () => {
    expect(spoken).toContain("thirty one percent");
    expect(spoken).toContain("five percent");
    expect(spoken).toContain("two thirds");
  });

  it("keeps the two times apart: a sample report in minutes, a first report on their own data in days", () => {
    expect(spoken).toContain("first report on their own data. fourteen days");
    expect(spoken).toContain("finished sample report in under four minutes");
    for (const [name, text] of Object.entries(formats)) {
      expect(text, name).not.toMatch(/\bfinished report\b/i);
      expect(text, name).not.toMatch(/\ba year\b/i);
    }
  });
});
