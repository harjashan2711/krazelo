import { PRODUCT_NAME } from "../site";
import { createHash } from "node:crypto";
import { generateText } from "ai";
import {
  buildTimeline,
  countWords,
  MAX_TRANSCRIPT_CHARS,
  parsePastedTranscript,
  parseTimedLines,
  plainText,
} from "../transcript";
import type { SourceMeta, SourceOrigin, TranscriptSegment } from "../types";
import { namedCache } from "./cache";
import { fastThinking, modelChain, modelFor } from "./models";
import { fetchCaptions, fetchOembed, fetchSupadata } from "./youtube";

/** A resolved transcript plus everything the UI needs to show about it. */
export interface Source {
  sourceId: string;
  videoId: string;
  title: string;
  author: string;
  origin: SourceOrigin;
  segments: TranscriptSegment[];
  hasTiming: boolean;
  usedShowNotesOnly: boolean;
}

export type SourceResult =
  | { ok: true; source: Source }
  | { ok: false; error: string; needsTranscript: boolean };

const sources = namedCache<Source>("sources", 200, 6 * 60 * 60 * 1000);

export function sourceKeyForVideo(videoId: string): string {
  return `yt:${videoId}`;
}

export function getCachedSource(sourceId: string): Source | undefined {
  return sources.get(sourceId);
}

function remember(source: Source): Source {
  sources.set(source.sourceId, source);
  return source;
}

export function toSourceMeta(source: Source, cached = false): SourceMeta {
  return {
    sourceId: source.sourceId,
    videoId: source.videoId,
    videoTitle: source.title,
    videoAuthor: source.author,
    origin: cached ? "cache" : source.origin,
    hasTiming: source.hasTiming,
    usedShowNotesOnly: source.usedShowNotesOnly,
    wordCount: countWords(source.segments),
    timeline: source.hasTiming ? buildTimeline(source.segments) : undefined,
    transcript: source.segments.slice(0, 400),
  };
}

/** Build a source from text the user pasted. */
export async function sourceFromPaste(
  pasted: string,
  videoId: string | null
): Promise<Source> {
  const parsed = parsePastedTranscript(pasted);
  const digest = createHash("sha1").update(pasted).digest("hex").slice(0, 16);
  let title = "Pasted transcript";
  let author = "Direct source";
  if (videoId) {
    const meta = await fetchOembed(videoId);
    if (meta) {
      title = meta.title;
      author = meta.author;
    }
  }
  return remember({
    sourceId: `paste:${digest}`,
    videoId: videoId ?? "pasted",
    title,
    author,
    origin: "paste",
    segments: parsed.segments,
    hasTiming: parsed.hasTiming,
    usedShowNotesOnly: false,
  });
}

/**
 * Ask Gemini to listen to a public YouTube video and write the transcript out.
 * Slow, but it works from any server IP, so it is the last resort before show notes.
 */
async function transcribeWithGemini(
  videoId: string,
  signal?: AbortSignal
): Promise<TranscriptSegment[]> {
  // Watching a video needs Gemini; other providers cannot take it.
  for (const id of modelChain("fast").filter((m) => !m.startsWith("groq:"))) {
    try {
      const { text } = await generateText({
        model: modelFor(id),
        maxRetries: 0,
        abortSignal: signal,
        timeout: { totalMs: 240_000 },
        providerOptions: {
          google: { ...fastThinking(id).google, mediaResolution: "MEDIA_RESOLUTION_LOW" },
        },
        messages: [
          {
            role: "user",
            content: [
              {
                type: "file",
                data: `https://www.youtube.com/watch?v=${videoId}`,
                mediaType: "video/mp4",
              },
              {
                type: "text",
                text:
                  "Transcribe everything that is spoken in this video, word for word. " +
                  "Output one line for every 10 to 20 seconds of speech in exactly this format: " +
                  "[MM:SS] what was said (use [H:MM:SS] after the first hour). " +
                  "Do not summarise, translate, add speaker labels, or write anything else.",
              },
            ],
          },
        ],
      });
      const segments = parseTimedLines(text);
      if (segments.length >= 3) return segments;
    } catch {
      // Try the next model in the chain.
    }
  }
  return [];
}

export interface AcquireOptions {
  /** Allow the slow Gemini transcription fallback. Off for the paste-time prefetch. */
  allowGemini: boolean;
  onStage?: (stage: string) => void;
  signal?: AbortSignal;
}

export async function acquireYoutubeSource(
  videoId: string,
  { allowGemini, onStage, signal }: AcquireOptions
): Promise<SourceResult & { cached?: boolean }> {
  const sourceId = sourceKeyForVideo(videoId);
  const hit = sources.get(sourceId);
  if (hit) return { ok: true, source: hit, cached: true };

  onStage?.("Fetching captions");
  // Metadata and captions are independent, so run them side by side.
  const [meta, captions] = await Promise.all([fetchOembed(videoId), fetchCaptions(videoId)]);
  const title = meta?.title ?? captions.title ?? "YouTube video";
  const author = meta?.author ?? "YouTube creator";

  const done = (segments: TranscriptSegment[], origin: SourceOrigin): SourceResult => ({
    ok: true,
    source: remember({
      sourceId,
      videoId,
      title,
      author,
      origin,
      segments,
      hasTiming: true,
      usedShowNotesOnly: false,
    }),
  });

  if (captions.segments.length > 0) return done(captions.segments, "captions");

  const viaSupadata = await fetchSupadata(videoId);
  if (viaSupadata.length > 5) return done(viaSupadata, "supadata");

  if (allowGemini && process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    onStage?.("No captions found, transcribing the audio");
    const viaGemini = await transcribeWithGemini(videoId, signal);
    if (viaGemini.length > 0) return done(viaGemini, "gemini");
  }

  const notes = captions.description?.trim();
  if (allowGemini && notes && notes.length >= 140) {
    return {
      ok: true,
      source: remember({
        sourceId,
        videoId,
        title,
        author,
        origin: "captions",
        segments: [{ sec: 0, text: notes.slice(0, MAX_TRANSCRIPT_CHARS) }],
        hasTiming: false,
        usedShowNotesOnly: true,
      }),
    };
  }

  return {
    ok: false,
    needsTranscript: true,
    error:
      `Couldn't get captions or audio for this video. Check that it is a public video, or paste the transcript and ${PRODUCT_NAME} will take it from there.`,
  };
}

export function transcriptText(source: Source): string {
  return plainText(source.segments);
}
