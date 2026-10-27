import type { ExtraId } from "./types";

// What the on-request formats are called, and the small amount of structure the captions have.
// Shared by the browser and the server so a limit is written down once.

export const EXTRA_INFO: Record<ExtraId, { label: string; tab: string; blurb: string }> = {
  article: {
    label: "Blog article",
    tab: "Article",
    blurb: "700 to 1,000 words with headings and one pull quote taken from the talk.",
  },
  youtube: {
    label: "YouTube description and chapters",
    tab: "YouTube",
    blurb: "A description, and chapters with timestamps from the transcript.",
  },
  captions: {
    label: "Short captions",
    tab: "Captions",
    blurb: "One each for Threads, Bluesky and Instagram, cut to fit each one's limit.",
  },
};

export type CaptionPlatform = "threads" | "bluesky" | "instagram";

export const CAPTION_LIMITS: Record<CaptionPlatform, number> = {
  threads: 500,
  bluesky: 300,
  instagram: 2200,
};

export const CAPTION_LABELS: Record<CaptionPlatform, string> = {
  threads: "Threads",
  bluesky: "Bluesky",
  instagram: "Instagram",
};

export const CAPTION_PLATFORMS: readonly CaptionPlatform[] = ["threads", "bluesky", "instagram"];

export type Captions = Record<CaptionPlatform, string>;

/** Captions are stored as one text with a heading per platform, so they save and export like the rest. */
export function joinCaptions(parts: Captions): string {
  return CAPTION_PLATFORMS.map((p) => `## ${CAPTION_LABELS[p]}\n${parts[p].trim()}`).join("\n\n");
}

export function parseCaptions(text: string): Captions {
  const result: Captions = { threads: "", bluesky: "", instagram: "" };
  for (const platform of CAPTION_PLATFORMS) {
    const heading = CAPTION_LABELS[platform];
    // `(?![\s\S])` is the end of the whole text. With the m flag a plain `$` would stop at the end of
    // any line, which cuts a caption off at its first blank line.
    const match = new RegExp(`^## ${heading}\\s*\\n([\\s\\S]*?)(?=\\n## |(?![\\s\\S]))`, "m").exec(text);
    if (match) result[platform] = match[1].trim();
  }
  return result;
}

/** Words in a piece of Markdown, ignoring heading marks and quote marks. */
export const markdownWords = (text: string) =>
  text
    .replace(/^[#>\s-]+/gm, "")
    .split(/\s+/)
    .filter(Boolean).length;
