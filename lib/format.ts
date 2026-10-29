import { PRODUCT_NAME } from "@/lib/site";
import type { Campaign } from "./types";

export function formatTimecode(sec?: number): string {
  if (typeof sec !== "number" || Number.isNaN(sec)) return "0:00";
  const safe = Math.max(0, Math.floor(sec));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const ss = String(secs).padStart(2, "0");
  if (hrs > 0) return `${hrs}:${String(mins).padStart(2, "0")}:${ss}`;
  return `${mins}:${ss}`;
}

export function formatSrtTimestamp(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const hrs = String(Math.floor(safe / 3600)).padStart(2, "0");
  const mins = String(Math.floor((safe % 3600) / 60)).padStart(2, "0");
  const secs = String(safe % 60).padStart(2, "0");
  return `${hrs}:${mins}:${secs},000`;
}

/** X counts every URL as 23 characters regardless of its real length. */
export function countXCharacters(text: string): number {
  return text.replace(/https?:\/\/\S+/gi, "x".repeat(23)).length;
}

export const X_LIMIT = 280;
/** LinkedIn truncates the feed preview at roughly this many characters on mobile. */
export const LINKEDIN_FOLD = 210;

export function stripThreadNumbering(text: string): string {
  return text.replace(/^\s*\(?\d+\s*\/\s*\d+\)?\s*[:.-]?\s*/, "").trim();
}

export function threadForCopy(campaign: Campaign, numbered: boolean): string {
  const total = campaign.thread.length;
  return campaign.thread
    .map((p, i) => (numbered ? `${i + 1}/${total} ${p.text}` : p.text))
    .join("\n\n");
}

const hasVideoId = (c: Campaign) => /^[A-Za-z0-9_-]{11}$/.test(c.videoId);

/** A link that opens the source video at a given second, or the plain timecode when there is no video. */
function momentLink(campaign: Campaign, sec: number): string {
  const code = formatTimecode(sec);
  return hasVideoId(campaign) ? `[${code}](https://youtu.be/${campaign.videoId}?t=${Math.floor(sec)})` : code;
}

/**
 * Everything in one tidy document: the thread, the LinkedIn post, the newsletter, the clips and the
 * hooks, each with a link back to the second it came from. It is what Copy all and Download write.
 */
export function campaignToMarkdown(campaign: Campaign, numbered = true): string {
  const total = campaign.thread.length;
  const byline = [campaign.videoAuthor, campaign.youtubeUrl ? `[Watch the source](${campaign.youtubeUrl})` : "Pasted transcript"]
    .filter(Boolean)
    .join(" \u00B7 ");

  const parts: string[] = [`# ${campaign.videoTitle || "Posts"}`, byline];
  if (campaign.thesis.trim()) parts.push(`> ${campaign.thesis.trim()}`);

  if (total > 0) {
    const posts = campaign.thread.map((p, i) => {
      const label = numbered && total > 1 ? `**${i + 1}/${total}**\n\n` : "";
      const cite = typeof p.sourceSec === "number" ? `\n\n*Said at ${momentLink(campaign, p.sourceSec)}*` : "";
      return `${label}${p.text}${cite}`;
    });
    parts.push(`## X thread\n\n${posts.join("\n\n---\n\n")}`);
  }

  if (campaign.linkedin.trim()) parts.push(`## LinkedIn post\n\n${campaign.linkedin.trim()}`);
  if (campaign.newsletter.trim()) parts.push(`## Newsletter\n\n${campaign.newsletter.trim()}`);

  if (campaign.clips.length > 0) {
    const clips = campaign.clips.map(
      (c) => `> \u201C${c.quote}\u201D\n>\n> **${c.headline}** \u00B7 ${momentLink(campaign, c.startSec)} \u00B7 ${c.verification}`
    );
    parts.push(`## Clip moments\n\n${clips.join("\n\n")}`);
  }

  // Added formats come after the five. The article keeps its own headings, moved down two levels.
  const demote = (md: string) => md.replace(/^(#{1,4}) /gm, "$1## ");
  if (campaign.extras?.article?.trim()) parts.push(`## Blog article\n\n${demote(campaign.extras.article.trim())}`);
  if (campaign.extras?.youtube?.trim()) parts.push(`## YouTube description\n\n${campaign.extras.youtube.trim()}`);
  if (campaign.extras?.captions?.trim()) parts.push(`## Short captions\n\n${demote(campaign.extras.captions.trim())}`);

  if (campaign.hooks.length > 0) {
    parts.push(`## Opening hooks\n\n${campaign.hooks.map((h) => `- **${h.angle}:** ${h.hook}`).join("\n")}`);
  }

  parts.push(`---\n\n*Written with ${PRODUCT_NAME}. Voice: ${campaign.tone}.*`);
  return parts.join("\n\n") + "\n";
}

export function clipsToSrt(campaign: Campaign, clipLengthSec = 30): string {
  return campaign.clips
    .map((clip, i) => {
      const start = formatSrtTimestamp(clip.startSec);
      const end = formatSrtTimestamp(clip.startSec + clipLengthSec);
      return `${i + 1}\n${start} --> ${end}\n[${clip.headline}]\n${clip.quote}`;
    })
    .join("\n\n");
}

export function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

export function readingMinutes(text: string): number {
  return Math.max(1, Math.round(wordCount(text) / 220));
}

export function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || PRODUCT_NAME.toLowerCase()
  );
}

export function relativeTime(iso: string, now = Date.now()): string {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return iso;
  const diff = Math.max(0, now - then);
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "Just now";
  if (min < 60) return `${min} min ago`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs} h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days} d ago`;
  return new Date(then).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}
