import { describe, expect, it } from "vitest";
import { normalizeNumbers } from "@/lib/server/normalize";

describe("normalizeNumbers", () => {
  it("turns amounts written out into symbols", () => {
    expect(normalizeNumbers("He had 50000 dollars")).toBe("He had $50,000");
    expect(normalizeNumbers("He had 50,000 dollars")).toBe("He had $50,000");
    expect(normalizeNumbers("raised 2 million dollars")).toBe("raised $2 million");
    expect(normalizeNumbers("a 2 billion dollar company")).toBe("a $2 billion company");
    expect(normalizeNumbers("it cost 5 dollars")).toBe("it cost $5");
    expect(normalizeNumbers("a 1.5 million dollar round")).toBe("a $1.5 million round");
  });

  it("adds thousands separators to bare numbers", () => {
    expect(normalizeNumbers("250000 people marched")).toBe("250,000 people marched");
    expect(normalizeNumbers("a 12000 word essay")).toBe("a 12,000 word essay");
    expect(normalizeNumbers("$50000 up front")).toBe("$50,000 up front");
  });

  it("leaves years, small numbers, percentages and formatted figures alone", () => {
    expect(normalizeNumbers("In 1984 and again in 2026")).toBe("In 1984 and again in 2026");
    expect(normalizeNumbers("Activation went from 19% to 44% in 6 weeks")).toBe(
      "Activation went from 19% to 44% in 6 weeks"
    );
    expect(normalizeNumbers("He raised $50,000 and 250,000 people came")).toBe(
      "He raised $50,000 and 250,000 people came"
    );
    expect(normalizeNumbers("version 3.1415 of the plan")).toBe("version 3.1415 of the plan");
  });

  it("does not touch the word dollars when no number goes with it", () => {
    expect(normalizeNumbers("Money, dollars and cents")).toBe("Money, dollars and cents");
  });

  it("is safe to run twice", () => {
    const once = normalizeNumbers("250000 people and 50000 dollars");
    expect(normalizeNumbers(once)).toBe(once);
  });
});
