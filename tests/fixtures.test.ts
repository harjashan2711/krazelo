import { describe, expect, it } from "vitest";
import { DEMO_QUOTES, SAMPLE_TRANSCRIPT, sampleClips } from "@/lib/mock-fixtures";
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
