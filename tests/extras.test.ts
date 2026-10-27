import { describe, expect, it } from "vitest";
import { CAPTION_LIMITS, joinCaptions, markdownWords, parseCaptions } from "@/lib/formats";
import {
  cleanChapters,
  composeArticle,
  composeCaptions,
  composeYoutube,
  dropUnverifiedQuotes,
  fitToLimit,
} from "@/lib/server/extras";
import type { TranscriptSegment } from "@/lib/types";

// One caption line every 20 seconds for ten minutes.
const segments: TranscriptSegment[] = Array.from({ length: 31 }, (_, i) => ({ sec: i * 20, text: `line ${i}` }));

describe("fitToLimit", () => {
  it("leaves text that already fits", () => {
    expect(fitToLimit("Short and sweet.", 100)).toBe("Short and sweet.");
  });

  it("cuts at the end of a sentence when it can", () => {
    const text = "First sentence is here and runs on a little. Second sentence goes on for quite a while and runs past the limit.";
    expect(fitToLimit(text, 60)).toBe("First sentence is here and runs on a little.");
  });

  it("does not cut back to a sentence under half the limit, since that wastes the room", () => {
    const text = "Hi there. And then a very long second sentence that goes on and on and on until the limit is long gone.";
    expect(fitToLimit(text, 60).endsWith("…")).toBe(true);
  });

  it("cuts at a word with an ellipsis when there is no sentence end", () => {
    const out = fitToLimit("one two three four five six seven eight nine ten", 24);
    expect(out.length).toBeLessThanOrEqual(24);
    expect(out.endsWith("…")).toBe(true);
    expect(out).not.toMatch(/\s…$/);
  });

  it("always honours the limit", () => {
    for (const limit of [30, 80, 300]) {
      expect(fitToLimit("word ".repeat(200), limit).length).toBeLessThanOrEqual(limit);
    }
  });
});

describe("captions", () => {
  it("round-trips through one text with a heading per platform", () => {
    const parts = { threads: "A thought.", bluesky: "Short one.", instagram: "Line one\n\n#tag #other" };
    expect(parseCaptions(joinCaptions(parts))).toEqual(parts);
  });

  it("fits every platform's limit", () => {
    const text = composeCaptions({ threads: "x ".repeat(600), bluesky: "y ".repeat(400), instagram: "z ".repeat(2000) });
    const parts = parseCaptions(text);
    expect(parts.threads.length).toBeLessThanOrEqual(CAPTION_LIMITS.threads);
    expect(parts.bluesky.length).toBeLessThanOrEqual(CAPTION_LIMITS.bluesky);
    expect(parts.instagram.length).toBeLessThanOrEqual(CAPTION_LIMITS.instagram);
  });

  it("parses what is there and leaves the rest empty", () => {
    expect(parseCaptions("## Bluesky\nonly this")).toEqual({ threads: "", bluesky: "only this", instagram: "" });
  });
});

describe("YouTube chapters", () => {
  const chapter = (sec: number, title: string) => ({ sec, title });

  it("starts at 0:00 even when the model's first chapter is a few seconds in", () => {
    const out = cleanChapters([chapter(5, "Why this matters"), chapter(120, "The problem"), chapter(300, "The fix")], segments);
    expect(out[0]).toEqual({ sec: 0, title: "Why this matters" });
  });

  it("adds an intro when the first chapter starts well into the talk", () => {
    const out = cleanChapters([chapter(100, "The problem"), chapter(200, "The turn"), chapter(400, "The lesson")], segments);
    expect(out[0]).toEqual({ sec: 0, title: "Intro" });
    expect(out).toHaveLength(4);
  });

  it("snaps seconds to a real caption line and keeps them in order", () => {
    const out = cleanChapters([chapter(305, "Late"), chapter(2, "Early"), chapter(121, "Middle")], segments);
    expect(out.map((c) => c.sec)).toEqual([0, 120, 300]);
  });

  it("drops chapters closer than ten seconds to the one before", () => {
    const out = cleanChapters(
      [chapter(0, "A"), chapter(20, "B"), chapter(20, "B again"), chapter(200, "C"), chapter(400, "D")],
      segments
    );
    expect(out.map((c) => c.title)).toEqual(["A", "B", "C", "D"]);
  });

  it("returns no chapters when fewer than three survive, since YouTube would ignore them", () => {
    expect(cleanChapters([chapter(0, "A"), chapter(100, "B")], segments)).toEqual([]);
  });

  it("writes the list the way YouTube reads it", () => {
    const text = composeYoutube(
      "A talk about onboarding.",
      [chapter(0, "Start"), chapter(120, "Middle"), chapter(400, "End")],
      segments,
      true
    );
    expect(text).toBe("A talk about onboarding.\n\nChapters\n0:00 Start\n2:00 Middle\n6:40 End");
  });

  it("gives only the description when the source has no timestamps", () => {
    expect(composeYoutube("Just the description.", [chapter(0, "A"), chapter(100, "B"), chapter(300, "C")], segments, false)).toBe(
      "Just the description."
    );
  });
});

describe("article pull quotes", () => {
  const corpus = "We deleted the setup wizard and loaded a sample dataset into every new account. Activation went up.";

  it("keeps a block quote that is word for word in the transcript", () => {
    const md = "Intro.\n\n> We deleted the setup wizard and loaded a sample dataset into every new account.\n\nMore.";
    expect(dropUnverifiedQuotes(md, corpus)).toBe(md);
  });

  it("removes a block quote that was invented", () => {
    const md = "Intro.\n\n> Revenue doubled every quarter after the redesign.\n\nMore.";
    expect(dropUnverifiedQuotes(md, corpus)).toBe("Intro.\n\nMore.");
  });

  it("ignores an attribution after a dash", () => {
    const md = "> “We deleted the setup wizard and loaded a sample dataset into every new account.” — Dana";
    expect(dropUnverifiedQuotes(md, corpus)).toBe(md);
  });

  it("leaves ordinary paragraphs and headings alone", () => {
    const md = "## A heading\n\nA paragraph that is not a quote.";
    expect(dropUnverifiedQuotes(md, corpus)).toBe(md);
  });

  it("does not check a quote while the article is still streaming", () => {
    const partial = composeArticle("Title", "Intro.\n\n> half a quo", corpus, false);
    expect(partial).toContain("> half a quo");
    expect(composeArticle("Title", "Intro.\n\n> half a quo", corpus, true)).not.toContain("half a quo");
  });

  it("puts the title on top as a heading", () => {
    expect(composeArticle("Why setup is the product", "Body.", corpus, true)).toBe("# Why setup is the product\n\nBody.");
  });
});

describe("markdownWords", () => {
  it("counts words, not heading or quote marks", () => {
    expect(markdownWords("# Title here\n\n> a quoted line\n\nBody text.")).toBe(7);
  });
});
