import { YoutubeTranscript } from "youtube-transcript";
import {
  decodeHtmlEntities,
  MAX_TRANSCRIPT_CHARS,
  normalizeCaptionItems,
} from "../transcript";
import type { TranscriptSegment } from "../types";

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

export async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 5_000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export interface VideoMeta {
  title: string;
  author: string;
}

export async function fetchOembed(videoId: string): Promise<VideoMeta | null> {
  try {
    const res = await fetchWithTimeout(
      `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`,
      {},
      3_500
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { title?: string; author_name?: string };
    return {
      title: data.title ? decodeHtmlEntities(data.title) : "YouTube video",
      author: data.author_name ? decodeHtmlEntities(data.author_name) : "YouTube creator",
    };
  } catch {
    return null;
  }
}

/** Bracket-balanced array extraction, so nested brackets inside captionTracks never break parsing. */
function extractBalancedJsonArray(source: string, marker: string): string | null {
  const markerIdx = source.indexOf(marker);
  if (markerIdx === -1) return null;
  const startIdx = source.indexOf("[", markerIdx + marker.length);
  if (startIdx === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = startIdx; i < source.length; i++) {
    const ch = source[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === "\\") {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;
    if (ch === "[") depth += 1;
    else if (ch === "]") {
      depth -= 1;
      if (depth === 0) return source.slice(startIdx, i + 1);
    }
  }
  return null;
}

interface WatchPage {
  segments: TranscriptSegment[];
  title?: string;
  description?: string;
}

/** Read caption tracks and the description straight from the watch page. */
async function scrapeWatchPage(videoId: string, timeoutMs: number): Promise<WatchPage> {
  const res = await fetchWithTimeout(
    `https://www.youtube.com/watch?v=${videoId}`,
    { headers: { "User-Agent": BROWSER_UA, "Accept-Language": "en-US,en;q=0.9" } },
    timeoutMs
  );
  const html = await res.text();
  const page: WatchPage = { segments: [] };

  const titleMatch = html.match(/<title>(.*?)<\/title>/);
  if (titleMatch) {
    page.title = decodeHtmlEntities(titleMatch[1].replace(" - YouTube", "").trim());
  }

  const descMatch = html.match(/"shortDescription":"((?:\\.|[^"\\])*)"/);
  if (descMatch?.[1]) {
    try {
      page.description = (JSON.parse(`"${descMatch[1]}"`) as string).trim();
    } catch {
      page.description = decodeHtmlEntities(descMatch[1].replace(/\\n/g, "\n")).trim();
    }
  }

  const rawTracks = extractBalancedJsonArray(html, '"captionTracks":');
  if (rawTracks) {
    const tracks = JSON.parse(rawTracks) as Array<{ baseUrl?: string; languageCode?: string }>;
    const track = tracks.find((t) => t.languageCode?.startsWith("en")) ?? tracks[0];
    if (track?.baseUrl) {
      const capRes = await fetchWithTimeout(track.baseUrl, {}, timeoutMs);
      const xml = await capRes.text();
      const tagRegex = /<text[^>]*start="([\d.]+)"[^>]*>([\s\S]*?)<\/text>/g;
      let m: RegExpExecArray | null;
      while ((m = tagRegex.exec(xml)) !== null) {
        const text = decodeHtmlEntities(m[2]).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
        if (text) page.segments.push({ sec: Math.round(Number.parseFloat(m[1]) || 0), text });
      }
    }
  }
  return page;
}

async function packageCaptions(videoId: string): Promise<TranscriptSegment[]> {
  // Ask for English first. Without a language the library returns whichever track is listed
  // first, which can be an auto-translation (an Arabic track came back for an English talk).
  try {
    return normalizeCaptionItems(
      await YoutubeTranscript.fetchTranscript(videoId, { lang: "en" })
    );
  } catch {
    return normalizeCaptionItems(await YoutubeTranscript.fetchTranscript(videoId));
  }
}

const isUsable = (segments: TranscriptSegment[]) =>
  segments.length > 5 && segments.reduce((n, s) => n + s.text.length, 0) > 80;

export interface CaptionResult {
  segments: TranscriptSegment[];
  /** Show notes, kept so the caller can use them if nothing better turns up. */
  description?: string;
  title?: string;
}

/**
 * Race the two caption strategies instead of trying them one after the other.
 * Returns as soon as either produces a usable transcript.
 */
export async function fetchCaptions(
  videoId: string,
  budgetMs = 5_000
): Promise<CaptionResult> {
  let page: WatchPage | undefined;

  const viaPackage = packageCaptions(videoId).then(
    (segments) => (isUsable(segments) ? segments : null),
    () => null
  );
  const viaPage = scrapeWatchPage(videoId, budgetMs).then(
    (p) => {
      page = p;
      return isUsable(p.segments) ? p.segments : null;
    },
    () => null
  );

  const winner = await new Promise<TranscriptSegment[] | null>((resolve) => {
    let pending = 2;
    const settle = (value: TranscriptSegment[] | null) => {
      if (value) resolve(value);
      else if (--pending === 0) resolve(null);
    };
    viaPackage.then(settle);
    viaPage.then(settle);
    setTimeout(() => resolve(null), budgetMs + 500);
  });

  const segments = winner ?? [];
  const total = segments.reduce((n, s) => n + s.text.length, 0);
  return {
    segments: total > MAX_TRANSCRIPT_CHARS ? trimToChars(segments, MAX_TRANSCRIPT_CHARS) : segments,
    description: page?.description,
    title: page?.title,
  };
}

function trimToChars(segments: TranscriptSegment[], max: number): TranscriptSegment[] {
  const out: TranscriptSegment[] = [];
  let used = 0;
  for (const s of segments) {
    if (used + s.text.length > max) break;
    out.push(s);
    used += s.text.length;
  }
  return out;
}

/** Optional managed transcript API. Only used when SUPADATA_API_KEY is set. */
export async function fetchSupadata(videoId: string): Promise<TranscriptSegment[]> {
  const key = process.env.SUPADATA_API_KEY?.trim();
  if (!key) return [];
  try {
    const res = await fetchWithTimeout(
      `https://api.supadata.ai/v1/transcript?url=${encodeURIComponent(
        `https://www.youtube.com/watch?v=${videoId}`
      )}&text=false`,
      { headers: { "x-api-key": key } },
      8_000
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      content?: Array<{ text: string; offset: number; duration?: number }>;
    };
    if (!Array.isArray(data.content)) return [];
    return normalizeCaptionItems(data.content);
  } catch {
    return [];
  }
}
