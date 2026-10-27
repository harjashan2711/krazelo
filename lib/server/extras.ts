import { formatTimecode } from "../format";
import { CAPTION_LIMITS, joinCaptions, type Captions } from "../formats";
import type { TranscriptSegment } from "../types";
import { snapToSegment, verifyQuote } from "../verification";

// The rules for the on-request formats that must hold whatever the model wrote.

/** Cut text to a limit at the end of a sentence if there is one, otherwise at a word, with an ellipsis. */
export function fitToLimit(text: string, limit: number): string {
  const clean = text.trim();
  if (clean.length <= limit) return clean;
  const room = clean.slice(0, limit);
  const sentenceEnd = Math.max(room.lastIndexOf(". "), room.lastIndexOf("! "), room.lastIndexOf("? "), room.lastIndexOf(".\n"));
  if (sentenceEnd > limit * 0.5) return room.slice(0, sentenceEnd + 1).trim();
  const lastSpace = room.lastIndexOf(" ", limit - 2);
  return `${room.slice(0, lastSpace > 0 ? lastSpace : limit - 1).trim()}…`;
}

export function composeCaptions(raw: Partial<Captions>): string {
  return joinCaptions({
    threads: fitToLimit(raw.threads ?? "", CAPTION_LIMITS.threads),
    bluesky: fitToLimit(raw.bluesky ?? "", CAPTION_LIMITS.bluesky),
    instagram: fitToLimit(raw.instagram ?? "", CAPTION_LIMITS.instagram),
  });
}

export interface RawChapter {
  sec?: number;
  title?: string;
}

const MIN_CHAPTER_GAP_SEC = 10;
const MIN_CHAPTERS = 3;

/**
 * YouTube only turns a list into chapters when the first one is at 0:00, there are at least three,
 * and they are at least ten seconds apart. The model proposes; these rules decide.
 */
export function cleanChapters(raw: RawChapter[], segments: TranscriptSegment[]): Array<{ sec: number; title: string }> {
  const snapped = raw
    .map((c) => ({ sec: snapToSegment(c.sec, segments), title: (c.title ?? "").replace(/\s+/g, " ").trim().slice(0, 60) }))
    .filter((c): c is { sec: number; title: string } => typeof c.sec === "number" && c.title.length > 0)
    .sort((a, b) => a.sec - b.sec);

  if (snapped.length === 0) return [];
  // The talk starts at zero, so the first chapter does too.
  const chapters = snapped[0].sec <= MIN_CHAPTER_GAP_SEC ? [{ ...snapped[0], sec: 0 }, ...snapped.slice(1)] : [{ sec: 0, title: "Intro" }, ...snapped];

  const kept: Array<{ sec: number; title: string }> = [];
  for (const c of chapters) {
    const previous = kept.at(-1);
    if (previous && c.sec - previous.sec < MIN_CHAPTER_GAP_SEC) continue;
    kept.push(c);
  }
  return kept.length >= MIN_CHAPTERS ? kept : [];
}

/** The description, then the chapters in the form YouTube reads. Without timing there are no chapters. */
export function composeYoutube(description: string, raw: RawChapter[], segments: TranscriptSegment[], timed: boolean): string {
  const text = description.trim();
  const chapters = timed ? cleanChapters(raw, segments) : [];
  if (chapters.length === 0) return text;
  return `${text}\n\nChapters\n${chapters.map((c) => `${formatTimecode(c.sec)} ${c.title}`).join("\n")}`;
}

const QUOTE_MARKS = /^[\s“”"']+|[\s“”"']+$/g;

/**
 * An article may carry a pull quote as a Markdown block quote. It has to be what the speaker said,
 * so a block quote that is not found in the transcript is removed rather than published.
 */
export function dropUnverifiedQuotes(markdown: string, corpus: string): string {
  const blocks = markdown.split(/\n{2,}/);
  return blocks
    .filter((block) => {
      if (!/^>/.test(block.trim())) return true;
      const quote = block
        .split("\n")
        .map((line) => line.replace(/^>\s?/, ""))
        .join(" ")
        // An attribution after a dash is not part of the words that were spoken.
        .split(/\s[—–-]{1,2}\s/)[0]
        .replace(QUOTE_MARKS, "");
      return quote.length === 0 || verifyQuote(quote, corpus) === "Verified";
    })
    .join("\n\n");
}

export function composeArticle(title: string, body: string, corpus: string, final: boolean): string {
  const heading = title.trim() ? `# ${title.trim()}\n\n` : "";
  const text = body.trim();
  // A half-streamed quote would look unverified, so quotes are only checked once the text is complete.
  return `${heading}${final ? dropUnverifiedQuotes(text, corpus) : text}`.trim();
}
