import { formatTimecode } from "./format";
import type { Timeline, TranscriptSegment } from "./types";

/** Hard ceiling on transcript characters sent to the model (~75k tokens, about 3 hours of speech). */
export const MAX_TRANSCRIPT_CHARS = 300_000;

const NAMED_ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&apos;": "'",
  "&#39;": "'",
  "&nbsp;": " ",
};

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&(amp|lt|gt|quot|apos|nbsp|#39);/g, (m) => NAMED_ENTITIES[m] ?? m)
    .replace(/&#(\d+);/g, (m, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isNaN(code) ? m : String.fromCodePoint(code);
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (m, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isNaN(code) ? m : String.fromCodePoint(code);
    });
}

function cleanSegmentText(text: string): string {
  return decodeHtmlEntities(text || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Caption libraries disagree on whether offsets are seconds or milliseconds.
 * Detect which one we got and normalise to whole seconds.
 */
export function normalizeCaptionItems(
  rawItems: Array<{ text: string; offset: number; duration?: number }>
): TranscriptSegment[] {
  if (rawItems.length === 0) return [];

  const maxOffset = rawItems.reduce((m, i) => Math.max(m, i.offset || 0), 0);
  let isMilliseconds = maxOffset > 18_000;
  if (!isMilliseconds && rawItems.length > 5) {
    const deltas: number[] = [];
    for (let i = 1; i < Math.min(rawItems.length, 15); i++) {
      const diff = (rawItems[i].offset || 0) - (rawItems[i - 1].offset || 0);
      if (diff > 0) deltas.push(diff);
    }
    const avg = deltas.length ? deltas.reduce((a, v) => a + v, 0) / deltas.length : 0;
    if (avg > 250) isMilliseconds = true;
  }

  return rawItems
    .map((item) => ({
      text: cleanSegmentText(item.text),
      sec: Math.max(
        0,
        Math.round(isMilliseconds ? (item.offset || 0) / 1000 : item.offset || 0)
      ),
    }))
    .filter((seg) => seg.text.length > 0);
}

/** Parse a pasted transcript, picking up [MM:SS] / H:MM:SS markers when they are present. */
export function parsePastedTranscript(raw: string): {
  segments: TranscriptSegment[];
  hasTiming: boolean;
} {
  const clean = raw.slice(0, MAX_TRANSCRIPT_CHARS).trim();
  const timeRegex = /\[?\(?(\d{1,2}):(\d{2})(?::(\d{2}))?\)?\]?/;
  const timed: TranscriptSegment[] = [];

  for (const line of clean.split(/\n+/)) {
    const match = line.match(timeRegex);
    if (!match) continue;
    const a = Number.parseInt(match[1], 10);
    const b = Number.parseInt(match[2], 10);
    const c = match[3] ? Number.parseInt(match[3], 10) : null;
    const sec = c !== null ? a * 3600 + b * 60 + c : a * 60 + b;
    const text = line.replace(timeRegex, "").replace(/\s+/g, " ").trim();
    if (text) timed.push({ sec, text });
  }

  if (timed.length >= 3) {
    timed.sort((x, y) => x.sec - y.sec);
    return { segments: timed, hasTiming: true };
  }
  return {
    segments: [{ text: clean.replace(/\s+/g, " "), sec: 0 }],
    hasTiming: false,
  };
}

/** Parse the "[MM:SS] text" lines a Gemini transcription pass returns. */
export function parseTimedLines(raw: string): TranscriptSegment[] {
  const out: TranscriptSegment[] = [];
  for (const line of raw.split(/\n+/)) {
    const m = line.match(/^\s*\[?(\d{1,2}):(\d{2})(?::(\d{2}))?\]?\s*[-–:]?\s*(.+)$/);
    if (!m) continue;
    const a = Number.parseInt(m[1], 10);
    const b = Number.parseInt(m[2], 10);
    const c = m[3] ? Number.parseInt(m[3], 10) : null;
    const sec = c !== null ? a * 3600 + b * 60 + c : a * 60 + b;
    const text = m[4].replace(/\s+/g, " ").trim();
    if (text) out.push({ sec, text });
  }
  return out.sort((x, y) => x.sec - y.sec);
}

export function plainText(segments: TranscriptSegment[]): string {
  return segments
    .map((s) => s.text)
    .join(" ")
    .trim();
}

export function countWords(segments: TranscriptSegment[]): number {
  let n = 0;
  for (const s of segments) n += s.text.split(/\s+/).filter(Boolean).length;
  return n;
}

export const TIMELINE_BUCKETS = 160;

/** Fine-grained word-density profile for the Source Strip. */
export function buildTimeline(segments: TranscriptSegment[]): Timeline | undefined {
  if (segments.length < 2) return undefined;
  const maxSec = segments[segments.length - 1].sec;
  if (maxSec <= 5) return undefined;

  const durationSec = Math.max(maxSec + 10, 30);
  const bucketCount = TIMELINE_BUCKETS;
  const counts = new Array<number>(bucketCount).fill(0);
  const bucketSec = durationSec / bucketCount;

  // Spread each segment's words over the time it was being spoken (until the next segment, at
  // most 25 s), so the strip reads as speech density rather than isolated spikes.
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const next = segments[i + 1]?.sec ?? seg.sec + 8;
    const span = Math.max(1, Math.min(next - seg.sec, 25));
    const words = seg.text.split(/\s+/).filter(Boolean).length;
    const first = Math.floor(seg.sec / bucketSec);
    const last = Math.min(bucketCount - 1, Math.floor((seg.sec + span) / bucketSec));
    const share = words / (last - first + 1);
    for (let b = Math.max(0, first); b <= last; b++) counts[b] += share;
  }

  const peak = Math.max(...counts, 1);
  return {
    durationSec,
    density: counts.map((c) => Number((c / peak).toFixed(2))),
  };
}

/**
 * Compact prompt form of the transcript. A `[123s]` marker is written whenever
 * at least `gapSec` seconds have passed, which keeps the token count low while
 * still giving the model real anchors to cite.
 */
export function toPromptTranscript(
  segments: TranscriptSegment[],
  hasTiming: boolean,
  gapSec = 20
): string {
  if (!hasTiming) return plainText(segments).slice(0, MAX_TRANSCRIPT_CHARS);

  const parts: string[] = [];
  let lastMarker = -Infinity;
  let total = 0;
  for (const seg of segments) {
    const marker =
      seg.sec - lastMarker >= gapSec
        ? `\n[${seg.sec}s ${formatTimecode(seg.sec)}] `
        : " ";
    if (marker.trim()) lastMarker = seg.sec;
    const piece = `${marker}${seg.text}`;
    if (total + piece.length > MAX_TRANSCRIPT_CHARS) break;
    parts.push(piece);
    total += piece.length;
  }
  return parts.join("").trim();
}

const YT_ID = /^[A-Za-z0-9_-]{11}$/;

export function extractVideoId(url: string): string | null {
  const trimmed = url.trim();
  if (YT_ID.test(trimmed)) return trimmed;
  const match = trimmed.match(
    /(?:youtube\.com\/(?:[^/]+\/.+\/|(?:v|e(?:mbed)?|shorts|live)\/|.*[?&]v=)|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[^A-Za-z0-9_-]|$)/
  );
  return match && YT_ID.test(match[1]) ? match[1] : null;
}
