import { NextResponse } from "next/server";
import { z } from "zod";
import { extractVideoId } from "@/lib/transcript";
import { isMockMode } from "@/lib/server/models";
import { clientKey, rateLimit } from "@/lib/server/ratelimit";
import { acquireYoutubeSource, toSourceMeta } from "@/lib/server/source";

export const maxDuration = 30;

const bodySchema = z.object({ url: z.string().trim().max(500) });

/**
 * Warm-up endpoint. The studio calls it the moment a valid YouTube link is pasted, so the
 * transcript is usually cached by the time the user presses Generate. It only tries the fast
 * paths (cache and captions); the slow audio fallback waits for the real request.
 */
export async function POST(req: Request) {
  const limit = rateLimit(`src:${clientKey(req)}`, 30, 60_000);
  if (!limit.ok) {
    return NextResponse.json({ ready: false }, { status: 429 });
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ready: false }, { status: 400 });

  const videoId = extractVideoId(parsed.data.url);
  if (!videoId) return NextResponse.json({ ready: false }, { status: 400 });

  if (isMockMode()) {
    return NextResponse.json({ ready: true, title: "Sample talk", author: "Founders Weekly" });
  }

  const result = await acquireYoutubeSource(videoId, { allowGemini: false });
  if (!result.ok) return NextResponse.json({ ready: false });

  const meta = toSourceMeta(result.source, Boolean(result.cached));
  return NextResponse.json({
    ready: true,
    title: meta.videoTitle,
    author: meta.videoAuthor,
    wordCount: meta.wordCount,
    durationSec: meta.timeline?.durationSec,
  });
}
