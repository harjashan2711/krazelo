import { formatTimecode, threadForCopy } from "./format";
import type { Campaign } from "./types";

export type WeekTab = "x" | "linkedin" | "newsletter" | "hooks" | "clips";

export interface WeekItem {
  /** Stable across edits, so a saved day order keeps pointing at the same post. */
  id: string;
  platform: "X" | "LinkedIn" | "Email";
  title: string;
  text: string;
  /** Second of the source this item cites, when it cites one. */
  sourceSec?: number;
  /** The studio tab where this item is edited. */
  tab: WeekTab;
}

export interface WeekDay {
  /** 0 is Monday. */
  day: number;
  label: string;
  short: string;
  item: WeekItem;
}

const DAYS = [
  ["Monday", "Mon"],
  ["Tuesday", "Tue"],
  ["Wednesday", "Wed"],
  ["Thursday", "Thu"],
  ["Friday", "Fri"],
  ["Saturday", "Sat"],
  ["Sunday", "Sun"],
] as const;

const hasVideo = (c: Campaign) => /^[A-Za-z0-9_-]{11}$/.test(c.videoId);

/** Every post the campaign can fill a day with, in the order they should be used. */
export function weekCandidates(campaign: Campaign, numbered = true): WeekItem[] {
  const thread: WeekItem | null =
    campaign.thread.length > 0
      ? {
          id: "thread",
          platform: "X",
          title: `X thread, ${campaign.thread.length} posts`,
          text: threadForCopy(campaign, numbered),
          sourceSec: campaign.thread[0]?.sourceSec,
          tab: "x",
        }
      : null;
  const linkedin: WeekItem | null = campaign.linkedin.trim()
    ? { id: "linkedin", platform: "LinkedIn", title: "LinkedIn post", text: campaign.linkedin, tab: "linkedin" }
    : null;
  const newsletter: WeekItem | null = campaign.newsletter.trim()
    ? { id: "newsletter", platform: "Email", title: "Newsletter", text: campaign.newsletter, tab: "newsletter" }
    : null;

  const hooks: WeekItem[] = campaign.hooks
    .filter((h) => h.hook.trim())
    .map((h, i) => ({ id: `hook-${i}`, platform: "X", title: `Hook: ${h.angle}`, text: h.hook, tab: "hooks" }));

  // A clip that is not in the transcript is never offered as a quote post.
  const clips: WeekItem[] = campaign.clips
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => c.verification !== "Not found" && c.quote.trim())
    .map(({ c, i }) => {
      const link = hasVideo(campaign) ? `\n\nhttps://youtu.be/${campaign.videoId}?t=${Math.floor(c.startSec)}` : "";
      return {
        id: `clip-${i}`,
        platform: "X" as const,
        title: `Quote: ${c.headline}`,
        text: `“${c.quote}”${link}`,
        sourceSec: c.startSec,
        tab: "clips" as const,
      };
    });

  // Big pieces first, then alternate short posts so no two quotes or hooks sit side by side.
  const ordered: Array<WeekItem | null | undefined> = [
    thread,
    linkedin,
    hooks[0],
    clips[0],
    newsletter,
    hooks[1],
    clips[1],
    hooks[2],
    clips[2],
    hooks[3],
    clips[3],
    hooks[4],
  ];
  return ordered.filter((x): x is WeekItem => Boolean(x));
}

/** Put items in the user's saved order. Items the order has never seen go last, in default order. */
export function applyOrder(items: WeekItem[], order?: string[]): WeekItem[] {
  if (!order || order.length === 0) return items;
  const rank = new Map(order.map((id, i) => [id, i]));
  return [...items].sort((a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity) || items.indexOf(a) - items.indexOf(b));
}

/** The seven-day plan: the first seven items, one per day, in the saved order. */
export function buildWeekPlan(campaign: Campaign, numbered = true): WeekDay[] {
  const picked = weekCandidates(campaign, numbered).slice(0, 7);
  return applyOrder(picked, campaign.weekOrder).map((item, day) => ({
    day,
    label: DAYS[day][0],
    short: DAYS[day][1],
    item,
  }));
}

/** Swap a day with its neighbour and return the new order of item ids. */
export function moveDay(plan: WeekDay[], day: number, direction: -1 | 1): string[] {
  const ids = plan.map((d) => d.item.id);
  const target = day + direction;
  if (target < 0 || target >= ids.length) return ids;
  [ids[day], ids[target]] = [ids[target], ids[day]];
  return ids;
}

// --- Dates --------------------------------------------------------------------------

/** `YYYY-MM-DD` for the coming Monday (today, if today is Monday), in local time. */
export function nextMonday(from: Date = new Date()): string {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const untilMonday = (8 - d.getDay()) % 7;
  d.setDate(d.getDate() + untilMonday);
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}

/** Add days to a `YYYY-MM-DD` string. Calendar arithmetic only, so daylight saving never shifts it. */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export const isDateString = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

export function formatShortDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

// --- Exports ------------------------------------------------------------------------

const csvCell = (value: string) => `"${value.replace(/"/g, '""')}"`;

export function weekToCsv(plan: WeekDay[], startDate: string): string {
  const rows = plan.map((d) =>
    [
      addDays(startDate, d.day),
      d.label,
      d.item.platform,
      d.item.title,
      d.item.text,
      typeof d.item.sourceSec === "number" ? formatTimecode(d.item.sourceSec) : "",
    ]
      .map(csvCell)
      .join(",")
  );
  return [["Date", "Day", "Platform", "Post", "Text", "Said at"].map(csvCell).join(","), ...rows].join("\r\n") + "\r\n";
}

export function weekToMarkdown(campaign: Campaign, plan: WeekDay[], startDate: string): string {
  const days = plan
    .map(
      (d) =>
        `## ${d.label}, ${formatShortDate(addDays(startDate, d.day))}: ${d.item.title} (${d.item.platform})\n\n${d.item.text}\n`
    )
    .join("\n");
  return `# Week plan: ${campaign.videoTitle}\n\nSource: ${campaign.youtubeUrl || "Pasted transcript"}\n\n${days}`;
}
