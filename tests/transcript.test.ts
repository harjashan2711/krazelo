import { describe, expect, it } from "vitest";
import {
  buildTimeline,
  decodeHtmlEntities,
  extractVideoId,
  normalizeCaptionItems,
  normalizeYoutubeInput,
  parsePastedTranscript,
  parseTimedLines,
  toPromptTranscript,
} from "@/lib/transcript";
import {
  countXCharacters,
  formatSrtTimestamp,
  formatTimecode,
  stripThreadNumbering,
} from "@/lib/format";

describe("normalizeYoutubeInput", () => {
  const id = "dQw4w9WgXcQ";
  const canonical = `https://www.youtube.com/watch?v=${id}`;

  it("accepts links with or without a protocol", () => {
    for (const input of [
      `youtu.be/${id}`,
      `youtube.com/watch?v=${id}`,
      `www.youtube.com/watch?v=${id}&list=PL123`,
      `m.youtube.com/watch?v=${id}`,
      `music.youtube.com/watch?v=${id}`,
      `https://youtu.be/${id}?t=42`,
      `  <https://www.youtube.com/watch?v=${id}>  `,
      `youtube.com/shorts/${id}`,
      `youtube.com/live/${id}`,
      `youtube.com/embed/${id}`,
      id,
    ]) {
      expect(normalizeYoutubeInput(input), input).toEqual({ videoId: id, url: canonical });
    }
  });

  it("rejects other hosts, other paths and empty input", () => {
    for (const input of [
      "",
      "   ",
      `example.com/watch?v=${id}`,
      `https://evil.com/?u=youtube.com/watch?v=${id}`,
      "youtube.com/watch?v=short",
      "youtube.com/",
      "not a link",
    ]) {
      expect(normalizeYoutubeInput(input), input).toBeNull();
    }
  });
});

describe("extractVideoId", () => {
  it("handles the common URL shapes", () => {
    const id = "dQw4w9WgXcQ";
    expect(extractVideoId(`https://www.youtube.com/watch?v=${id}`)).toBe(id);
    expect(extractVideoId(`https://youtu.be/${id}?t=42`)).toBe(id);
    expect(extractVideoId(`https://www.youtube.com/shorts/${id}`)).toBe(id);
    expect(extractVideoId(`https://www.youtube.com/live/${id}`)).toBe(id);
    expect(extractVideoId(`https://www.youtube.com/embed/${id}`)).toBe(id);
    expect(extractVideoId(id)).toBe(id);
  });

  it("rejects things that are not videos", () => {
    expect(extractVideoId("https://example.com/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(extractVideoId("not a url")).toBeNull();
    expect(extractVideoId("")).toBeNull();
  });
});

describe("normalizeCaptionItems", () => {
  it("treats large offsets as milliseconds", () => {
    const out = normalizeCaptionItems([
      { text: "a", offset: 1000 },
      { text: "b", offset: 25_000 },
    ]);
    expect(out.map((s) => s.sec)).toEqual([1, 25]);
  });

  it("keeps small offsets as seconds", () => {
    const out = normalizeCaptionItems([
      { text: "a", offset: 1 },
      { text: "b", offset: 25 },
    ]);
    expect(out.map((s) => s.sec)).toEqual([1, 25]);
  });

  it("decodes entities, strips tags and drops empty lines", () => {
    const out = normalizeCaptionItems([
      { text: "it&#39;s <b>fine</b> &amp; good", offset: 0 },
      { text: "   ", offset: 5 },
    ]);
    expect(out).toEqual([{ text: "it's fine & good", sec: 0 }]);
  });
});

describe("parsePastedTranscript", () => {
  it("uses bracketed timecodes when there are enough of them", () => {
    const { segments, hasTiming } = parsePastedTranscript(
      "[00:05] hello there\n[01:10] second thought\n[1:02:03] much later"
    );
    expect(hasTiming).toBe(true);
    expect(segments.map((s) => s.sec)).toEqual([5, 70, 3723]);
    expect(segments[0].text).toBe("hello there");
  });

  it("falls back to one untimed block", () => {
    const { segments, hasTiming } = parsePastedTranscript("just some words\nacross lines");
    expect(hasTiming).toBe(false);
    expect(segments).toHaveLength(1);
    expect(segments[0].text).toBe("just some words across lines");
  });
});

describe("parseTimedLines", () => {
  it("parses model transcription output and sorts it", () => {
    const out = parseTimedLines("[01:00] later\n[00:03] first\nnoise line\n0:10 - middle");
    expect(out).toEqual([
      { sec: 3, text: "first" },
      { sec: 10, text: "middle" },
      { sec: 60, text: "later" },
    ]);
  });
});

describe("buildTimeline", () => {
  it("returns 160 normalised buckets", () => {
    const segs = Array.from({ length: 60 }, (_, i) => ({ sec: i * 10, text: "word ".repeat(i % 7 + 1) }));
    const tl = buildTimeline(segs);
    expect(tl?.density).toHaveLength(160);
    expect(Math.max(...(tl?.density ?? []))).toBe(1);
  });

  it("returns nothing for untimed or tiny sources", () => {
    expect(buildTimeline([{ sec: 0, text: "x" }])).toBeUndefined();
    expect(buildTimeline([{ sec: 0, text: "a" }, { sec: 3, text: "b" }])).toBeUndefined();
  });
});

describe("toPromptTranscript", () => {
  it("adds a marker only after the gap has passed", () => {
    const text = toPromptTranscript(
      [
        { sec: 0, text: "one" },
        { sec: 5, text: "two" },
        { sec: 25, text: "three" },
      ],
      true,
      20
    );
    expect(text).toContain("[0s 0:00] one two");
    expect(text).toContain("[25s 0:25] three");
    expect(text.match(/\[/g)).toHaveLength(2);
  });

  it("returns plain text when the source has no timing", () => {
    expect(toPromptTranscript([{ sec: 0, text: "all of it" }], false)).toBe("all of it");
  });
});

describe("formatters", () => {
  it("formats timecodes", () => {
    expect(formatTimecode(65)).toBe("1:05");
    expect(formatTimecode(3725)).toBe("1:02:05");
    expect(formatTimecode(undefined)).toBe("0:00");
    expect(formatSrtTimestamp(3725)).toBe("01:02:05,000");
  });

  it("counts URLs as 23 characters for X", () => {
    expect(countXCharacters("see https://example.com/a/very/long/path/that/goes/on")).toBe(4 + 23);
  });

  it("removes thread numbering the model sometimes adds", () => {
    expect(stripThreadNumbering("1/6 Hello")).toBe("Hello");
    expect(stripThreadNumbering("(2/7) - Hello")).toBe("Hello");
    expect(stripThreadNumbering("Hello 1/2 cup")).toBe("Hello 1/2 cup");
  });

  it("decodes numeric entities", () => {
    expect(decodeHtmlEntities("&#x41;&#66;&amp;")).toBe("AB&");
  });
});
