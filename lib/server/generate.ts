import { Output, streamText } from "ai";
import { stripThreadNumbering, formatTimecode } from "../format";
import { plainText, toPromptTranscript } from "../transcript";
import type {
  ClipMoment,
  FormatId,
  SectionPayloads,
  StreamEvent,
  ThreadPost,
} from "../types";
import { snapToSegment, verifyQuote } from "../verification";
import { explainFailure } from "./errors";
import { composeArticle, composeCaptions, composeYoutube } from "./extras";
import { normalizeNumbers } from "./normalize";
import {
  fastThinking,
  markModelFailure,
  markModelSuccess,
  modelChain,
  modelFor,
  orderByHealth,
  type ModelRole,
} from "./models";
import {
  buildSourceBlock,
  articleSchema,
  buildSystemPrompt,
  captionsSchema,
  clipsSchema,
  hooksSchema,
  linkedinSchema,
  newsletterSchema,
  taskFor,
  threadSchema,
  youtubeSchema,
  type VoiceSettings,
} from "./prompts";
import type { Source } from "./source";

// If the primary model has shown nothing after this long, start the next one in parallel.
const HEDGE_AFTER_MS = 6_000;
// Give up on a model that has produced no content by now.
const FIRST_OUTPUT_MS = 20_000;
const SECTION_TOTAL_MS = 60_000;
const PARTIAL_EMIT_INTERVAL_MS = 90;

const SECTION_ROLE: Record<FormatId, ModelRole> = {
  article: "writer",
  youtube: "writer",
  captions: "fast",
  hooks: "fast",
  clips: "fast",
  thread: "writer",
  linkedin: "writer",
  newsletter: "writer",
};

type Emit = (event: StreamEvent) => void;

interface Context {
  source: Source;
  voice: VoiceSettings;
  system: string;
  sourceBlock: string;
  corpus: string;
  signal?: AbortSignal;
  emit: Emit;
}

// Shapes of the (possibly incomplete) objects the model streams back.
interface Loose {
  thesis?: string;
  hooks?: Array<{ angle?: string; hook?: string } | undefined>;
  posts?: Array<{ text?: string; sourceSec?: number } | undefined>;
  post?: string;
  clips?: Array<{ startSec?: number; headline?: string; quote?: string } | undefined>;
  subject?: string;
  body?: string;
  takeaways?: Array<string | undefined>;
  title?: string;
  description?: string;
  chapters?: Array<{ sec?: number; title?: string } | undefined>;
  threads?: string;
  bluesky?: string;
  instagram?: string;
}

function toPayload<S extends FormatId>(
  section: S,
  raw: Loose,
  ctx: Context,
  final: boolean
): SectionPayloads[S];
function toPayload(
  section: FormatId,
  raw: Loose,
  ctx: Context,
  final: boolean
): SectionPayloads[FormatId] {
  const { segments, hasTiming } = ctx.source;

  switch (section) {
    case "hooks":
      return {
        thesis: normalizeNumbers(raw.thesis?.trim() ?? ""),
        hooks: (raw.hooks ?? [])
          .filter((h): h is { angle?: string; hook?: string } => Boolean(h?.hook))
          .map((h) => ({ angle: h.angle ?? "Direct", hook: normalizeNumbers((h.hook ?? "").trim()) })),
      };

    case "thread": {
      const posts: ThreadPost[] = [];
      for (const p of raw.posts ?? []) {
        const text = normalizeNumbers(stripThreadNumbering(p?.text ?? ""));
        if (!text) continue;
        posts.push({
          text,
          sourceSec:
            hasTiming && final ? snapToSegment(p?.sourceSec, segments) : undefined,
        });
      }
      return posts;
    }

    case "linkedin":
      return normalizeNumbers((raw.post ?? "").trim());

    case "clips": {
      const clips: ClipMoment[] = [];
      for (const c of raw.clips ?? []) {
        const quote = c?.quote?.trim();
        if (!quote) continue;
        const startSec = hasTiming ? (snapToSegment(c?.startSec, segments) ?? 0) : 0;
        clips.push({
          startSec,
          timestamp: formatTimecode(startSec),
          headline: normalizeNumbers(c?.headline?.trim() || "Key moment"),
          quote,
          // Quotes are only checked once complete; a half-streamed quote would read as a false alarm.
          verification: final ? verifyQuote(quote, ctx.corpus) : "Paraphrased",
        });
      }
      return final ? clips.sort((a, b) => a.startSec - b.startSec) : clips;
    }

    case "article":
      return composeArticle(raw.title ?? "", normalizeNumbers(raw.body ?? ""), ctx.corpus, final);

    case "youtube":
      return composeYoutube(
        normalizeNumbers(raw.description ?? ""),
        (raw.chapters ?? []).filter((c): c is { sec?: number; title?: string } => Boolean(c)),
        segments,
        // Chapters need real timestamps, and a half-streamed list is not worth snapping.
        hasTiming && final
      );

    case "captions":
      return composeCaptions({
        threads: normalizeNumbers(raw.threads ?? ""),
        bluesky: normalizeNumbers(raw.bluesky ?? ""),
        instagram: normalizeNumbers(raw.instagram ?? ""),
      });

    case "newsletter": {
      const subject = raw.subject?.trim();
      const body = raw.body?.trim();
      const bullets = (raw.takeaways ?? [])
        .filter((t): t is string => Boolean(t?.trim()))
        .map((t) => `- ${t.trim()}`)
        .join("\n");
      return normalizeNumbers([subject ? `Subject: ${subject}` : "", body ?? "", bullets].filter(Boolean).join("\n\n"));
    }
  }
}

function schemaFor(section: FormatId, timed: boolean) {
  switch (section) {
    case "article":
      return articleSchema;
    case "youtube":
      return youtubeSchema(timed);
    case "captions":
      return captionsSchema;
    case "hooks":
      return hooksSchema;
    case "thread":
      return threadSchema(timed);
    case "linkedin":
      return linkedinSchema;
    case "clips":
      return clipsSchema(timed);
    case "newsletter":
      return newsletterSchema;
  }
}

/** True once a payload carries something worth showing (the first partials are often empty). */
function hasContent(section: FormatId, payload: SectionPayloads[FormatId]): boolean {
  if (section === "hooks") {
    const p = payload as SectionPayloads["hooks"];
    return p.thesis.length > 0 || p.hooks.length > 0;
  }
  return typeof payload === "string" ? payload.length > 0 : (payload as unknown[]).length > 0;
}

/**
 * Draft one section. The primary model runs first; if it has produced nothing after
 * HEDGE_AFTER_MS, the next model starts in parallel and the first to produce real content wins
 * (the loser is cancelled). A model that errors or goes silent is replaced immediately.
 */
async function runSection(section: FormatId, ctx: Context): Promise<number> {
  const started = Date.now();
  const timed = ctx.source.hasTiming;
  const schema = schemaFor(section, timed);
  const chain = orderByHealth(modelChain(SECTION_ROLE[section]));
  const controllers = chain.map(() => new AbortController());

  let winner = -1;
  // Every failure is kept: the first model's "daily quota" is more useful than the fallback's timeout.
  const failures: string[] = [];

  async function attempt(idx: number): Promise<boolean> {
    const modelId = chain[idx];
    const own = controllers[idx];
    const signal = ctx.signal ? AbortSignal.any([own.signal, ctx.signal]) : own.signal;
    let streamError: unknown;
    let timedOut = false;
    let sawContent = false;

    // Aborts the attempt if no real content has arrived in time.
    const watchdog = setTimeout(() => {
      if (!sawContent) {
        timedOut = true;
        own.abort();
      }
    }, FIRST_OUTPUT_MS);

    // Claim the section for this model and cancel every other attempt.
    const claim = () => {
      if (winner === -1) {
        winner = idx;
        controllers.forEach((c, j) => j !== idx && c.abort());
      }
      return winner === idx;
    };

    try {
      const result = streamText({
        model: modelFor(modelId),
        system: ctx.system,
        // Transcript first, task last: the long shared prefix is what gets cached.
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: ctx.sourceBlock },
              { type: "text", text: `TASK\n${taskFor(section, timed, ctx.voice.signOff)}` },
            ],
          },
        ],
        // The schema is chosen per section at runtime, so TypeScript cannot narrow the union.
        // Results are read back through the `Loose` shape below.
        output: Output.object({ schema: schema as never }),
        providerOptions: fastThinking(modelId),
        maxRetries: 0,
        abortSignal: signal,
        timeout: { totalMs: SECTION_TOTAL_MS },
        onError: ({ error }) => {
          streamError = error;
        },
      });

      let lastEmit = 0;
      for await (const partial of result.partialOutputStream) {
        const payload = toPayload(section, partial as Loose, ctx, false);
        if (!hasContent(section, payload)) continue;
        if (!claim()) return false;
        sawContent = true;
        clearTimeout(watchdog);
        const now = Date.now();
        if (now - lastEmit < PARTIAL_EMIT_INTERVAL_MS) continue;
        lastEmit = now;
        ctx.emit({ type: "section", section, data: payload, final: false });
      }

      const output = (await result.output) as Loose;
      if (streamError) throw streamError;
      if (!claim()) return false;
      ctx.emit({
        type: "section",
        section,
        data: toPayload(section, output, ctx, true),
        final: true,
      });
      markModelSuccess(modelId);
      return true;
    } catch (err) {
      // Losing the race or a client disconnect is not a model failure.
      const cancelled = own.signal.aborted && !timedOut;
      if (!cancelled && !ctx.signal?.aborted) {
        markModelFailure(modelId);
        const reason = streamError ?? err;
        const message = reason instanceof Error ? reason.message : String(reason);
        failures.push(message);
        console.warn(`[ScriptMatrix] ${section} failed on ${modelId}${timedOut ? " (no output in time)" : ""}: ${message}`);
      }
      if (winner === idx) winner = -1;
      return false;
    } finally {
      clearTimeout(watchdog);
    }
  }

  const succeeded = await new Promise<boolean>((resolve) => {
    let launched = 0;
    let active = 0;
    let settled = false;
    let hedgeTimer: ReturnType<typeof setTimeout> | undefined;

    const settle = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(hedgeTimer);
      resolve(ok);
    };

    const launch = () => {
      if (settled || launched >= chain.length) return;
      const idx = launched++;
      active++;
      clearTimeout(hedgeTimer);
      if (launched < chain.length) hedgeTimer = setTimeout(launch, HEDGE_AFTER_MS);

      void attempt(idx).then((ok) => {
        active--;
        if (settled) return;
        if (ok) return settle(true);
        // Another attempt already owns the section; let it finish.
        if (winner !== -1) return;
        if (ctx.signal?.aborted) return settle(false);
        if (launched < chain.length) return launch();
        if (active === 0) settle(false);
      });
    };
    launch();
  });

  if (!succeeded) {
    ctx.emit({
      type: "section-error",
      section,
      error: explainFailure(failures),
    });
  }
  return Date.now() - started;
}
export interface GenerateOptions {
  source: Source;
  voice: VoiceSettings;
  sections: readonly FormatId[];
  signal?: AbortSignal;
  emit: Emit;
}

/** Stream every requested section in parallel. Returns per-section timings in ms. */
export async function generateSections({
  source,
  voice,
  sections,
  signal,
  emit,
}: GenerateOptions): Promise<Record<string, number>> {
  const transcript = toPromptTranscript(source.segments, source.hasTiming);
  const ctx: Context = {
    source,
    voice,
    system: buildSystemPrompt(voice),
    sourceBlock: buildSourceBlock(source.title, source.author, transcript, source.hasTiming),
    corpus: plainText(source.segments),
    signal,
    emit,
  };

  const timings: Record<string, number> = {};
  await Promise.all(
    sections.map(async (section) => {
      timings[section] = await runSection(section, ctx);
    })
  );
  return timings;
}
