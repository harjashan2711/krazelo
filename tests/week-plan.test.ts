import { describe, expect, it } from "vitest";
import { buildIcs, foldLine, icsEscape } from "@/lib/ics";
import { sampleCampaign } from "@/lib/mock-fixtures";
import { quoteFontSize, wrapText } from "@/lib/quote-card";
import { firstThreadPost, linkedInComposerUrl, xComposerUrl } from "@/lib/share";
import {
  addDays,
  applyOrder,
  buildWeekPlan,
  isDateString,
  moveDay,
  nextMonday,
  weekCandidates,
  weekToCsv,
} from "@/lib/week-plan";

describe("week plan", () => {
  it("fills seven days from the sample, thread first", () => {
    const plan = buildWeekPlan(sampleCampaign());
    expect(plan).toHaveLength(7);
    expect(plan[0].item.id).toBe("thread");
    expect(plan[0].label).toBe("Monday");
    expect(plan[1].item.id).toBe("linkedin");
    expect(plan.map((d) => d.day)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("never offers a quote that is not in the transcript", () => {
    const c = sampleCampaign();
    c.clips = c.clips.map((clip) => ({ ...clip, verification: "Not found" as const }));
    expect(weekCandidates(c).some((i) => i.id.startsWith("clip"))).toBe(false);
  });

  it("plans only what exists", () => {
    const c = sampleCampaign();
    c.thread = [];
    c.linkedin = "";
    c.newsletter = "";
    c.hooks = [];
    c.clips = [];
    expect(buildWeekPlan(c)).toEqual([]);
  });

  it("gives a clip a link that opens the video at that second", () => {
    const c = sampleCampaign();
    c.videoId = "dQw4w9WgXcQ";
    const clip = weekCandidates(c).find((i) => i.id === "clip-0");
    expect(clip?.text).toContain("https://youtu.be/dQw4w9WgXcQ?t=");
  });

  it("moves a day and keeps the order across edits", () => {
    const c = sampleCampaign();
    const plan = buildWeekPlan(c);
    const order = moveDay(plan, 0, 1);
    expect(order.slice(0, 2)).toEqual([plan[1].item.id, plan[0].item.id]);

    c.weekOrder = order;
    const moved = buildWeekPlan(c);
    expect(moved[0].item.id).toBe(plan[1].item.id);
    expect(moved[1].item.id).toBe(plan[0].item.id);
  });

  it("does not move past either end", () => {
    const plan = buildWeekPlan(sampleCampaign());
    const ids = plan.map((d) => d.item.id);
    expect(moveDay(plan, 0, -1)).toEqual(ids);
    expect(moveDay(plan, 6, 1)).toEqual(ids);
  });

  it("puts items an order has never seen last", () => {
    const items = weekCandidates(sampleCampaign()).slice(0, 3);
    const ordered = applyOrder(items, [items[2].id]);
    expect(ordered[0].id).toBe(items[2].id);
    expect(ordered.slice(1).map((i) => i.id)).toEqual([items[0].id, items[1].id]);
  });
});

describe("dates", () => {
  it("finds the coming Monday", () => {
    expect(nextMonday(new Date(2026, 9, 27))).toBe("2026-11-02"); // a Tuesday
    expect(nextMonday(new Date(2026, 10, 2))).toBe("2026-11-02"); // already Monday
    expect(nextMonday(new Date(2026, 10, 1))).toBe("2026-11-02"); // a Sunday
  });

  it("adds days across month and year ends", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2026-02-27", 2)).toBe("2026-03-01");
  });

  it("validates date strings", () => {
    expect(isDateString("2026-11-02")).toBe(true);
    expect(isDateString("11/02/2026")).toBe(false);
    expect(isDateString("")).toBe(false);
  });
});

describe("exports", () => {
  it("writes a CSV with escaped quotes and one row per day", () => {
    const c = sampleCampaign();
    c.linkedin = 'He said "stop", then left.';
    const csv = weekToCsv(buildWeekPlan(c), "2026-11-02");
    const rows = csv.trim().split("\r\n");
    expect(rows[0]).toBe('"Date","Day","Platform","Post","Text","Said at"');
    expect(rows).toHaveLength(8);
    expect(csv).toContain('He said ""stop"", then left.');
    expect(rows[1].startsWith('"2026-11-02","Monday"')).toBe(true);
  });

  it("writes a valid calendar with one event per post", () => {
    const plan = buildWeekPlan(sampleCampaign());
    const ics = buildIcs(plan, { campaignId: "abc", title: "Talk", startDate: "2026-11-02", now: new Date("2026-10-27T10:00:00Z") });
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(7);
    expect(ics).toContain("DTSTART:20261102T090000");
    expect(ics).toContain("DTSTART:20261108T090000");
    expect(ics).toContain("DTSTAMP:20261027T100000Z");
    expect(ics).toContain("UID:abc-thread@scriptmatrix");
  });

  it("escapes text and folds long lines on character boundaries", () => {
    expect(icsEscape("a, b; c\\d\ne")).toBe("a\\, b\\; c\\\\d\\ne");
    const folded = foldLine("DESCRIPTION:" + "é".repeat(80));
    const encoder = new TextEncoder();
    for (const line of folded.split("\r\n")) expect(encoder.encode(line).length).toBeLessThanOrEqual(75);
    expect(folded.replace(/\r\n /g, "")).toBe("DESCRIPTION:" + "é".repeat(80));
  });
});

describe("share links", () => {
  it("encodes the text for each composer", () => {
    expect(xComposerUrl("a & b?")).toBe("https://x.com/intent/post?text=a%20%26%20b%3F");
    expect(linkedInComposerUrl("hi there")).toBe("https://www.linkedin.com/feed/?shareActive=true&text=hi%20there");
  });

  it("takes the first post of a thread", () => {
    expect(firstThreadPost("1/3 One\n\n2/3 Two\n\n3/3 Three")).toBe("1/3 One");
  });
});

describe("quote card", () => {
  const measure = (s: string) => s.length * 10;

  it("wraps to the width and keeps every word", () => {
    const lines = wrapText("one two three four five six seven", 100, measure);
    expect(lines.every((l) => measure(l) <= 100)).toBe(true);
    expect(lines.join(" ")).toBe("one two three four five six seven");
  });

  it("keeps a word longer than the line on its own line", () => {
    expect(wrapText("a extraordinarily b", 60, measure)).toEqual(["a", "extraordinarily", "b"]);
  });

  it("shrinks the type as the quote grows", () => {
    expect(quoteFontSize(40)).toBeGreaterThan(quoteFontSize(120));
    expect(quoteFontSize(120)).toBeGreaterThan(quoteFontSize(220));
    expect(quoteFontSize(220)).toBeGreaterThan(quoteFontSize(400));
  });
});
