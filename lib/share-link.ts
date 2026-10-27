import { z } from "zod";
import type { Campaign } from "./types";

// A share link carries the posts inside the link itself, in the part after "#". Browsers never send
// that part to a server, so there is nothing to store, nothing to pay for, and nothing to leak from
// ScriptMatrix. The trade-off is that a link cannot be revoked: anyone who has it can read the posts.

const VERSION = 1;
/** Beyond this a link starts to break in chat apps and email, so the studio warns instead. */
export const MAX_LINK_CHARS = 12_000;

const text = (max: number) => z.string().max(max);

const sharedSchema = z.object({
  v: z.literal(VERSION),
  title: text(300),
  author: text(200),
  youtubeUrl: text(500),
  videoId: text(40),
  tone: text(120),
  thesis: text(600),
  hooks: z.array(z.object({ angle: text(40), hook: text(400) })).max(8),
  thread: z.array(z.object({ text: text(600), sourceSec: z.number().optional() })).max(14),
  linkedin: text(6000),
  clips: z
    .array(
      z.object({
        startSec: z.number(),
        timestamp: text(12),
        headline: text(200),
        quote: text(800),
        verification: z.enum(["Verified", "Paraphrased", "Not found"]),
      })
    )
    .max(8),
  newsletter: text(6000),
  /** Name and handle shown on the previews, as the sender set them. */
  name: text(60),
  createdAt: text(40),
});

export type SharedWork = z.infer<typeof sharedSchema>;

/** Only what a reader needs. The transcript and timeline stay out, which keeps links short. */
export function toShared(campaign: Campaign, name: string): SharedWork {
  return {
    v: VERSION,
    title: campaign.videoTitle,
    author: campaign.videoAuthor,
    youtubeUrl: campaign.youtubeUrl,
    videoId: campaign.videoId,
    tone: campaign.tone,
    thesis: campaign.thesis,
    hooks: campaign.hooks,
    thread: campaign.thread,
    linkedin: campaign.linkedin,
    clips: campaign.clips,
    newsletter: campaign.newsletter,
    name,
    createdAt: campaign.createdAt,
  };
}

const toBase64Url = (bytes: Uint8Array) => {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

const fromBase64Url = (value: string) => {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (value.length % 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
};

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const buffer = await new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream)).arrayBuffer();
  return new Uint8Array(buffer);
}

/** Compress and encode a piece of work for the part of a link after "#". */
export async function encodeShare(work: SharedWork): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(work));
  return toBase64Url(await pipe(json, new CompressionStream("gzip")));
}

/** The reverse. Returns null for anything that is not a valid, current share payload. */
export async function decodeShare(fragment: string): Promise<SharedWork | null> {
  const raw = fragment.replace(/^#/, "").trim();
  if (!raw || raw.length > MAX_LINK_CHARS * 4) return null;
  try {
    const json = new TextDecoder().decode(await pipe(fromBase64Url(raw), new DecompressionStream("gzip")));
    const parsed = sharedSchema.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
