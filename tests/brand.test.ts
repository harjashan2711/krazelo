import { describe, expect, it } from "vitest";
import { cleanHandle, findAvoided, MAX_AVOID_WORDS, parseAvoidWords } from "@/lib/brand";

describe("parseAvoidWords", () => {
  it("splits on commas, semicolons and new lines, and drops blanks and repeats", () => {
    expect(parseAvoidWords("leverage, Synergy;\nholistic,, leverage ")).toEqual(["leverage", "Synergy", "holistic"]);
  });

  it("handles nothing", () => {
    expect(parseAvoidWords(undefined)).toEqual([]);
    expect(parseAvoidWords("  ,  ")).toEqual([]);
  });

  it("caps how many words and how long each one can be", () => {
    const many = Array.from({ length: 40 }, (_, i) => `word${i}`).join(",");
    expect(parseAvoidWords(many)).toHaveLength(MAX_AVOID_WORDS);
    expect(parseAvoidWords("x".repeat(100))[0]).toHaveLength(40);
  });
});

describe("findAvoided", () => {
  it("finds whole words regardless of case", () => {
    expect(findAvoided("We will Leverage the data.", ["leverage"])).toEqual(["leverage"]);
  });

  it("does not match inside a longer word", () => {
    expect(findAvoided("The leveraged buyout", ["leverage"])).toEqual([]);
    expect(findAvoided("a synergistic plan", ["synergy"])).toEqual([]);
  });

  it("matches phrases, and words with punctuation next to them", () => {
    expect(findAvoided("It is a win-win. Truly.", ["win-win"])).toEqual(["win-win"]);
    expect(findAvoided("Let me circle back.", ["circle back"])).toEqual(["circle back"]);
  });

  it("is safe with characters that mean something in a pattern", () => {
    expect(findAvoided("Costs $5 (really).", ["$5", "(really)"])).toEqual(["$5", "(really)"]);
  });

  it("returns nothing for empty input", () => {
    expect(findAvoided("", ["x"])).toEqual([]);
    expect(findAvoided("text", [])).toEqual([]);
  });
});

describe("cleanHandle", () => {
  it("strips the @, spaces and punctuation, and shortens to 15", () => {
    expect(cleanHandle("@Dana Reyes!")).toBe("DanaReyes");
    expect(cleanHandle("a_very_long_handle_indeed")).toHaveLength(15);
  });
});
