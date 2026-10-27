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

export function campaignToMarkdown(campaign: Campaign, numbered = true): string {
  const hooks = campaign.hooks.map((h) => `- **${h.angle}:** ${h.hook}`).join("\n");
  const clips = campaign.clips
    .map(
      (c) =>
        `- [${c.timestamp}] **${c.headline}** (${c.verification}): "${c.quote}"`
    )
    .join("\n");
  return `# ${campaign.videoTitle}
Source: ${campaign.youtubeUrl || "Pasted transcript"}
Creator: ${campaign.videoAuthor}
Voice: ${campaign.tone}

## Core thesis
${campaign.thesis}

## X thread
${threadForCopy(campaign, numbered)}

## LinkedIn essay
${campaign.linkedin}

## Clip moments
${clips}

## Opening hooks
${hooks}

## Newsletter
${campaign.newsletter}
`;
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
      .slice(0, 48) || "scriptmatrix"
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
