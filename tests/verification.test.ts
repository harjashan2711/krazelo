import { describe, expect, it } from "vitest";
import {
  containsBannedPattern,
  findBannedPhrases,
  nearestSegment,
  snapToSegment,
  verifyQuote,
} from "@/lib/verification";

const segments = [
  { sec: 0, text: "welcome" },
  { sec: 30, text: "second" },
  { sec: 95, text: "third" },
  { sec: 600, text: "last" },
];

describe("snapToSegment", () => {
  it("returns the exact second when it exists", () => {
    expect(snapToSegment(95, segments)).toBe(95);
  });

  it("snaps to the nearest earlier or later segment", () => {
    expect(snapToSegment(40, segments)).toBe(30);
    expect(snapToSegment(70, segments)).toBe(95);
    expect(snapToSegment(5000, segments)).toBe(600);
    expect(snapToSegment(-20, segments)).toBe(0);
  });

  it("returns undefined when there is no usable timing", () => {
    expect(snapToSegment(undefined, segments)).toBeUndefined();
    expect(snapToSegment(Number.NaN, segments)).toBeUndefined();
    expect(snapToSegment(10, [])).toBeUndefined();
    expect(snapToSegment(10, [{ sec: 0, text: "untimed blob" }])).toBeUndefined();
  });
});

describe("nearestSegment", () => {
  it("finds the segment closest to a second", () => {
    expect(nearestSegment(100, segments)?.text).toBe("third");
    expect(nearestSegment(10, [])).toBeNull();
  });
});

describe("verifyQuote", () => {
  const transcript =
    "So the thing nobody tells you about shipping is that you will be wrong about the first version, and that is completely fine.";

  it("verifies an exact quote regardless of punctuation and case", () => {
    expect(verifyQuote("Nobody tells you about shipping", transcript)).toBe("Verified");
  });

  it("does not verify a quote that only contains a verbatim five-word run", () => {
    // Five real words with an invented frame around them is not the speaker's sentence.
    expect(verifyQuote("Honestly you will be wrong about it all", transcript)).toBe("Paraphrased");
    expect(
      verifyQuote("The one rule: you will be wrong about the first version and nobody will ever forgive you for it", transcript)
    ).toBe("Paraphrased");
  });

  it("verifies a long quote with one word changed", () => {
    expect(
      verifyQuote("the thing nobody tells you about shipping is that you will be wrong about the first draft, and that is completely fine", transcript)
    ).toBe("Verified");
  });

  it("makes a short quote match whole", () => {
    expect(verifyQuote("you will be right", transcript)).not.toBe("Verified");
  });

  it("marks reworded quotes as paraphrased", () => {
    expect(
      verifyQuote("shipping first version wrong fine completely", transcript)
    ).toBe("Paraphrased");
  });

  it("marks invented quotes as not found", () => {
    expect(
      verifyQuote("Revenue doubled every quarter thanks to pricing", transcript)
    ).toBe("Not found");
    expect(verifyQuote("", transcript)).toBe("Not found");
  });
});

describe("banned phrases", () => {
  it("flags classic AI tells", () => {
    expect(containsBannedPattern("In today's fast-paced world")).toBe(true);
    expect(containsBannedPattern("Let’s dive in.")).toBe(true);
    expect(containsBannedPattern("It's not a tool, it's a movement")).toBe(true);
    expect(containsBannedPattern("We delve into the details")).toBe(true);
  });

  it("leaves ordinary writing alone", () => {
    expect(containsBannedPattern("We shipped on Tuesday and fixed three bugs.")).toBe(
      false
    );
    expect(findBannedPhrases("Plain sentence.")).toEqual([]);
  });

  it("reports which pattern matched", () => {
    expect(findBannedPhrases("A real game-changer")).toContain("“game-changer”");
  });
});
