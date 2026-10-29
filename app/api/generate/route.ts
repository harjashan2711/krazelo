import { PRODUCT_NAME } from "@/lib/site";
import { NextResponse } from "next/server";
import { z } from "zod";
import { MAX_AVOID_FIELD, MAX_SIGN_OFF, parseAvoidWords } from "@/lib/brand";
import { extractVideoId } from "@/lib/transcript";
import { AUDIENCES, EXTRA_IDS, SECTION_IDS, TONES, type FormatId, type StreamEvent } from "@/lib/types";
import { generateSections } from "@/lib/server/generate";
import { DAILY_LIMIT_MESSAGE } from "@/lib/server/errors";
import { allModelsExhausted, hasApiKey, isMockMode } from "@/lib/server/models";
import { mockMeta, runMock } from "@/lib/server/mock";
import { clientKey, rateLimit } from "@/lib/server/ratelimit";
import { getAccount, monthlyUsage, planLimit, recordGeneration } from "@/lib/server/account";
import { createClient } from "@/lib/supabase/server";
import {
  acquireYoutubeSource,
  getCachedSource,
  sourceFromPaste,
  toSourceMeta,
  type Source,
} from "@/lib/server/source";

// Long videos may need the Gemini transcription fallback. Vercel Hobby allows up to 300 s with Fluid compute.
export const maxDuration = 300;

const MAX_BODY_CHARS = 400_000;
// With accounts enabled, visitors who are not signed in get a small daily allowance to try it.
const GUEST_RUNS_PER_DAY = 2;

const bodySchema = z.object({
  youtubeUrl: z.string().trim().max(500).optional(),
  pastedTranscript: z.string().optional(),
  sourceId: z.string().max(80).optional(),
  tone: z.string().optional(),
  audience: z.string().optional(),
  voiceSample: z.string().max(2_500).optional(),
  includeEmojis: z.boolean().optional(),
  perspective: z.enum(["own", "other"]).optional(),
  speaker: z.string().trim().max(80).optional(),
  brand: z
    .object({ avoidWords: z.string().max(MAX_AVOID_FIELD).optional(), signOff: z.string().max(MAX_SIGN_OFF).optional() })
    .optional(),
  sections: z.array(z.enum([...SECTION_IDS, ...EXTRA_IDS] as [string, ...string[]])).optional(),
});

function fail(error: string, status: number, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ error, ...extra }, { status });
}

export async function POST(req: Request) {
  const limit = rateLimit(`gen:${clientKey(req)}`, 12, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: `Too many requests. Try again in ${limit.retryAfterSec} seconds.` },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  const raw = await req.text().catch(() => "");
  if (raw.length > MAX_BODY_CHARS) {
    return fail("That transcript is too large. Keep pasted text under 300,000 characters.", 413);
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return fail("Malformed request.", 400);
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) return fail("Invalid request.", 400);
  const body = parsed.data;

  const mock = isMockMode();
  if (!mock && !hasApiKey()) {
    return fail(
      "GOOGLE_GENERATIVE_AI_API_KEY is missing. Add it to .env.local and restart the server.",
      500
    );
  }

  // Every model has told us today's allowance is spent: say so now, before fetching a transcript.
  if (!mock && allModelsExhausted()) {
    return fail(DAILY_LIMIT_MESSAGE, 503, { code: "daily-limit", action: "sample" });
  }

  const youtubeUrl = body.youtubeUrl ?? "";
  const pasted = body.pastedTranscript?.trim() ?? "";
  const videoId = youtubeUrl ? extractVideoId(youtubeUrl) : null;
  if (youtubeUrl && !videoId) {
    return fail(
      "That link doesn't contain a valid YouTube video ID. Check the URL and try again.",
      400
    );
  }
  if (!youtubeUrl && !pasted && !body.sourceId) {
    return fail("Enter a YouTube link or paste a transcript to begin.", 400);
  }

  const tone = TONES.find((t) => t === body.tone) ?? TONES[0];
  const audience = AUDIENCES.find((a) => a === body.audience) ?? AUDIENCES[0];
  const sections = body.sections?.length
    ? (body.sections as FormatId[])
    : SECTION_IDS;

  // Plan limits apply to full generations only; regenerating one section is free.
  const fullRun = sections.length === SECTION_IDS.length;
  const account = mock ? null : await getAccount();
  let usageClient: Awaited<ReturnType<typeof createClient>> | null = null;

  if (account?.configured && fullRun) {
    if (!account.userId) {
      const guest = rateLimit(`guest:${clientKey(req)}`, GUEST_RUNS_PER_DAY, 24 * 60 * 60 * 1000);
      if (!guest.ok) {
        return fail("You have used today's free tries. Create a free account to keep going.", 401, {
          action: "login",
        });
      }
    } else {
      const used = await monthlyUsage(account.userId);
      const limit = planLimit(account.plan);
      if (used >= limit) {
        return fail(`You have used all ${limit} videos on the ${account.plan} plan this month.`, 402, {
          action: "upgrade",
        });
      }
      usageClient = await createClient();
    }
  }

  const encoder = new TextEncoder();
  const abort = new AbortController();
  req.signal.addEventListener("abort", () => abort.abort());

  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      const emit = (event: StreamEvent) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        } catch {
          closed = true;
        }
      };
      const finish = () => {
        if (closed) return;
        closed = true;
        try {
          controller.close();
        } catch {
          // Already closed by the client.
        }
      };

      const t0 = Date.now();
      try {
        if (mock) {
          emit({ type: "stage", stage: "Reading the transcript" });
          emit({ type: "meta", meta: mockMeta() });
          emit({ type: "stage", stage: "Drafting posts" });
          const timings = await runMock(sections, emit);
          emit({ type: "done", timings: { ...timings, total: Date.now() - t0 } });
          return;
        }

        // 1. Resolve the transcript (cache -> captions -> fallbacks).
        let source: Source | undefined;
        let fromCache = false;

        if (body.sourceId) {
          source = getCachedSource(body.sourceId);
          fromCache = Boolean(source);
        }

        if (!source && pasted) {
          emit({ type: "stage", stage: "Reading the transcript" });
          source = await sourceFromPaste(pasted, videoId);
        } else if (!source && videoId) {
          const result = await acquireYoutubeSource(videoId, {
            allowGemini: true,
            onStage: (stage) => emit({ type: "stage", stage }),
            signal: abort.signal,
          });
          if (!result.ok) {
            emit({ type: "error", error: result.error, needsTranscript: result.needsTranscript });
            return;
          }
          source = result.source;
          fromCache = Boolean(result.cached);
        }

        if (!source) {
          emit({
            type: "error",
            error: "Your session expired. Paste the transcript or link again.",
            needsTranscript: true,
          });
          return;
        }

        const plainLength = source.segments.reduce((n, s) => n + s.text.length, 0);
        if (plainLength < 60) {
          emit({
            type: "error",
            error: "That transcript is too short to write from. Paste more of it.",
            needsTranscript: true,
          });
          return;
        }

        const sourceMs = Date.now() - t0;
        emit({ type: "meta", meta: toSourceMeta(source, fromCache) });

        // The source resolved, so this run counts against the monthly allowance.
        if (usageClient && account?.userId) {
          await recordGeneration(usageClient, account.userId).catch((err) =>
            console.error(`[${PRODUCT_NAME}] could not record usage:`, err)
          );
        }

        // 2. Draft every section in parallel, streaming as they type.
        emit({ type: "stage", stage: "Drafting posts" });
        const timings = await generateSections({
          source,
          voice: {
            tone,
            audience,
            voiceSample: body.voiceSample?.trim() ?? "",
            includeEmojis: Boolean(body.includeEmojis),
            avoidWords: parseAvoidWords(body.brand?.avoidWords),
            signOff: body.brand?.signOff?.trim() ?? "",
            perspective: body.perspective ?? "own",
            speaker: body.speaker ?? "",
          },
          sections,
          signal: abort.signal,
          emit,
        });

        const total = Date.now() - t0;
        console.log(
          `[${PRODUCT_NAME}] ${source.sourceId} source=${sourceMs}ms ` +
            Object.entries(timings)
              .map(([k, v]) => `${k}=${v}ms`)
              .join(" ") +
            ` total=${total}ms`
        );
        emit({ type: "done", timings: { source: sourceMs, ...timings, total } });
      } catch (err) {
        console.error(`[${PRODUCT_NAME}] generation failed:`, err);
        emit({
          type: "error",
          error: "Something went wrong while generating. Try again, or paste the transcript.",
        });
      } finally {
        finish();
      }
    },
    cancel() {
      abort.abort();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
