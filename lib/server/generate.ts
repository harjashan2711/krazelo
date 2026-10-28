import { Output, streamText } from "ai";
import { checkClaims, indexCorpus, type CorpusIndex } from "../claims";
import { checkAcrossFormats, checkListCounts } from "../consistency";
import { findPovLeaks } from "../perspective";
import { stripTimestampMentions } from "../timestamps";
import { stripThreadNumbering, formatTimecode } from "../format";
import { applyTerms, recoverTerms, termsBlock, type Glossary } from "../terms";
import { reasonFor, sectionLine, statusOf, type Attempt } from "./log-line";
import { infoFields, rateLimitInfo, type RateLimitInfo } from "./rate-limit-info";
import { hedgeAllowed, retryPlan, sleep } from "./retry";
import { plainText, toPromptTranscript } from "../transcript";
import type {
  ClipMoment,
  FormatId,
  TextFlag,
  SectionPayloads,
  StreamEvent,
  ThreadPost,
} from "../types";
import { snapToSegment, verifyQuote } from "../verification";
import { classifyFailure, describeError, explainFailure, type FailureKind } from "./errors";
import { composeArticle, composeCaptions, composeYoutube } from "./extras";
import { normalizeNumbers } from "./normalize";
import {
  intendedModel,
  isLightModel,
  isModelExhausted,
  markModelExhausted,
  markModelFailure,
  markModelSuccess,
  modelChain,
  modelFor,
  orderByHealth,
  providerOptionsFor,
  type ModelRole,
} from "./models";
import {
  buildSourceBlock,
  SECTIONS_WITH_TIMING,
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
  /** The transcript with time markers, for the sections that place something in the video. */
  sourceBlock: string;
  /** How long a model may stay silent before the next one starts alongside it. Tests shorten it. */
  hedgeAfterMs?: number;
  /** The same transcript as plain text, for every other section, so a marker cannot become a "fact". */
  plainBlock: string;
  corpus: string;
  index: CorpusIndex;
  glossary: Glossary;
  /** Each section's finished text, kept so formats can be compared with each other at the end. */
  finished: Map<FormatId, SectionPayloads[FormatId]>;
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
  // Numbers and acronyms are put right in code, never left to the model. Clip quotes stay word for word.
  const fix = (text: string) => applyTerms(normalizeNumbers(stripTimestampMentions(text, ctx.corpus)), ctx.glossary);

  switch (section) {
    case "hooks":
      return {
        thesis: fix(raw.thesis?.trim() ?? ""),
        hooks: (raw.hooks ?? [])
          .filter((h): h is { angle?: string; hook?: string } => Boolean(h?.hook))
          .map((h) => ({ angle: h.angle ?? "Direct", hook: fix((h.hook ?? "").trim()) })),
      };

    case "thread": {
      const posts: ThreadPost[] = [];
      for (const p of raw.posts ?? []) {
        const text = fix(stripThreadNumbering(p?.text ?? ""));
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
      return fix((raw.post ?? "").trim());

    case "clips": {
      const clips: ClipMoment[] = [];
      for (const c of raw.clips ?? []) {
        const quote = c?.quote?.trim();
        if (!quote) continue;
        const startSec = hasTiming ? (snapToSegment(c?.startSec, segments) ?? 0) : 0;
        clips.push({
          startSec,
          timestamp: formatTimecode(startSec),
          headline: fix(c?.headline?.trim() || "Key moment"),
          quote,
          // Quotes are only checked once complete; a half-streamed quote would read as a false alarm.
          verification: final ? verifyQuote(quote, ctx.corpus) : "Paraphrased",
        });
      }
      return final ? clips.sort((a, b) => a.startSec - b.startSec) : clips;
    }

    case "article":
      return composeArticle(applyTerms(raw.title ?? "", ctx.glossary), fix(raw.body ?? ""), ctx.corpus, final);

    case "youtube":
      return composeYoutube(
        fix(raw.description ?? ""),
        (raw.chapters ?? []).filter((c): c is { sec?: number; title?: string } => Boolean(c)),
        segments,
        // Chapters need real timestamps, and a half-streamed list is not worth snapping.
        hasTiming && final
      );

    case "captions":
      return composeCaptions({
        threads: fix(raw.threads ?? ""),
        bluesky: fix(raw.bluesky ?? ""),
        instagram: fix(raw.instagram ?? ""),
      });

    case "newsletter": {
      const subject = raw.subject?.trim();
      const body = raw.body?.trim();
      const bullets = (raw.takeaways ?? [])
        .filter((t): t is string => Boolean(t?.trim()))
        .map((t) => `- ${t.trim()}`)
        .join("\n");
      return fix([subject ? `Subject: ${subject}` : "", body ?? "", bullets].filter(Boolean).join("\n\n"));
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

/** The separate pieces of text in a section, each of which a flag can point at. */
function textPieces(section: FormatId, payload: SectionPayloads[FormatId]): Array<{ text: string; index?: number }> {
  switch (section) {
    case "hooks": {
      const p = payload as SectionPayloads["hooks"];
      // The thesis is a summary line shown on its own card; only the hooks are posts a person would publish.
      return p.hooks.map((h, index) => ({ text: h.hook, index }));
    }
    case "thread":
      return (payload as SectionPayloads["thread"]).map((post, index) => ({ text: post.text, index }));
    case "clips":
      // Quotes are verified word for word; headlines are captions, not claims.
      return [];
    case "newsletter":
      // The takeaways are bullets of advice, not claims about the talk.
      return [{ text: (payload as string).split("\n").filter((l) => !/^- /.test(l)).join("\n") }];
    default:
      return [{ text: payload as string }];
  }
}

/** Sentences in a finished section that the transcript does not back up. */
export function claimFlags(
  section: FormatId,
  payload: SectionPayloads[FormatId],
  ctx: Pick<Context, "voice" | "corpus" | "index">
): TextFlag[] {
  const flags: TextFlag[] = [];
  for (const { text, index } of textPieces(section, payload)) {
    // In someone else's video, a first-person retelling of the speaker's story is the worst slip.
    const leaks = ctx.voice.perspective === "other" ? findPovLeaks(text, ctx.corpus) : [];
    const who = ctx.voice.speaker?.trim() || "the speaker";
    for (const sentence of leaks) {
      flags.push({
        kind: "claim",
        section,
        index,
        sentence,
        reason: "speaker-story",
        detail: `This retells ${who}'s story in the first person, as if it were yours.`,
        severity: "high",
      });
    }
    for (const f of checkClaims(text, ctx.corpus, { index: ctx.index, speaker: ctx.voice.speaker })) {
      if (!leaks.includes(f.sentence)) flags.push({ ...f, section, index });
    }
    flags.push(...checkListCounts(text, section, index));
  }
  return flags;
}

/** Counts that disagree between formats, once they have all been written. */
function crossFormatFlags(ctx: Context): TextFlag[] {
  const formats = [...ctx.finished].map(([section, payload]) => ({
    section,
    text: textPieces(section, payload).map((p) => p.text).join("\n"),
  }));
  return checkAcrossFormats(formats, ctx.corpus);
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
 * (the loser is cancelled). A model that errors or goes silent is replaced immediately, after at most
 * one more try of the same model when the failure is the kind that usually passes (see ./retry).
 */
async function runSection(section: FormatId, ctx: Context): Promise<number> {
  const started = Date.now();
  const timed = ctx.source.hasTiming;
  const schema = schemaFor(section, timed);
  const role = SECTION_ROLE[section];
  const chain = orderByHealth(modelChain(role));
  const controllers = chain.map(() => new AbortController());

  let winner = -1;
  // Every failure is kept: the first model's "daily quota" is more useful than the fallback's timeout.
  const failures: string[] = [];
  // What happened on each model, for the one log line this section gets at the end.
  const attempts: Attempt[] = [];

  /** One run of one model. It reports how it ended and leaves the decision about what next to the caller. */
  type Tried =
    | { ok: true }
    | { ok: false; cancelled: true }
    | { ok: false; cancelled: false; message: string; kind: FailureKind; status?: number; info: RateLimitInfo };

  async function tryOnce(idx: number, tryNo: number, lowReasoning: boolean): Promise<Tried> {
    const modelId = chain[idx];
    const attemptStart = Date.now();
    const record = (outcome: Attempt["outcome"], extra: Partial<Attempt> = {}) =>
      // Ordered by chain position, then by try, so a retry sits right after the try it follows.
      attempts.push({ order: idx * 10 + tryNo, model: modelId, outcome, ms: Date.now() - attemptStart, ...extra });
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
              { type: "text", text: SECTIONS_WITH_TIMING.includes(section) ? ctx.sourceBlock : ctx.plainBlock },
              { type: "text", text: `TASK\n${taskFor(section, timed, ctx.voice.signOff, ctx.voice.perspective ?? "own")}` },
            ],
          },
        ],
        // The schema is chosen per section at runtime, so TypeScript cannot narrow the union.
        // Results are read back through the `Loose` shape below.
        output: Output.object({ schema: schema as never }),
        providerOptions: providerOptionsFor(modelId, { lowReasoning }),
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
        if (!claim()) {
          record("cancelled");
          return { ok: false, cancelled: true };
        }
        sawContent = true;
        clearTimeout(watchdog);
        const now = Date.now();
        if (now - lastEmit < PARTIAL_EMIT_INTERVAL_MS) continue;
        lastEmit = now;
        ctx.emit({ type: "section", section, data: payload, final: false });
      }

      const output = (await result.output) as Loose;
      if (streamError) throw streamError;
      if (!claim()) {
        record("cancelled");
        return { ok: false, cancelled: true };
      }
      // Token counts are numbers only, and a provider that does not report them is no reason to fail.
      const usage = await Promise.resolve(result.totalUsage).catch(() => undefined);
      record("ok", { tokens: { in: usage?.inputTokens, out: usage?.outputTokens } });
      const finalPayload = toPayload(section, output, ctx, true);
      ctx.emit({ type: "section", section, data: finalPayload, final: true });
      markModelSuccess(modelId);
      ctx.finished.set(section, finalPayload);
      ctx.emit({ type: "flags", kind: "claim", sections: [section], flags: claimFlags(section, finalPayload, ctx) });
      // The main writing model was meant to write this. If a lighter one did, say so.
      const intended = intendedModel(role);
      if (role === "writer" && modelId !== intended) {
        ctx.emit({
          type: "notice",
          code: "lighter-model",
          sections: [section],
          reason: isModelExhausted(intended) ? "daily-limit" : "unavailable",
        });
      }
      return { ok: true };
    } catch (err) {
      // Losing the race or a client disconnect is not a model failure.
      const cancelled = own.signal.aborted && !timedOut;
      if (cancelled || ctx.signal?.aborted) {
        record("cancelled");
        if (winner === idx) winner = -1;
        return { ok: false, cancelled: true };
      }
      const reason = streamError ?? err;
      const message = describeError(reason);
      const kind: FailureKind = timedOut ? "timeout" : classifyFailure(message);
      const status = statusOf(reason);
      const info = rateLimitInfo(reason);
      record("failed", { reason: reasonFor(message, timedOut), status, info: infoFields(info) || undefined });
      if (winner === idx) winner = -1;
      return { ok: false, cancelled: false, message, kind, status, info };
    } finally {
      clearTimeout(watchdog);
    }
  }

  /** Run one model: try it, and once more if the failure is one that usually passes, then give up on it. */
  async function attempt(idx: number): Promise<boolean> {
    const modelId = chain[idx];
    let lowReasoning = false;
    for (let tryNo = 0; ; tryNo++) {
      const result = await tryOnce(idx, tryNo, lowReasoning);
      if (result.ok) return true;
      if (result.cancelled) return false;

      const plan =
        tryNo === 0
          ? retryPlan({ kind: result.kind, status: result.status, info: result.info, elapsedMs: Date.now() - started })
          : null;
      if (plan && !ctx.signal?.aborted && !controllers[idx].signal.aborted) {
        lowReasoning = plan.lowReasoning;
        await sleep(plan.waitMs, AbortSignal.any([controllers[idx].signal, ...(ctx.signal ? [ctx.signal] : [])]));
        // Another model may have written the section while this one waited.
        if (controllers[idx].signal.aborted || ctx.signal?.aborted) return false;
        continue;
      }

      // Out of tries on this model. How it counts against the model depends on what went wrong: a spent
      // day is remembered for an hour, a busy or rate-limited model goes to the back of the line for a
      // moment, and an answer that did not validate says nothing about the model, so it is left alone.
      failures.push(result.message);
      if (result.kind === "daily-quota") markModelExhausted(modelId);
      else if (result.kind !== "invalid-output") markModelFailure(modelId);
      return false;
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
      // Neither a slow model nor a failed one is a reason to hand a writing section to the lightest model
      // while a better one is still working on it. The lightest starts once the others are done.
      if (!hedgeAllowed({ role, nextIsLight: isLightModel(chain[launched]), active })) return;
      const idx = launched++;
      active++;
      clearTimeout(hedgeTimer);
      if (launched < chain.length) hedgeTimer = setTimeout(launch, ctx.hedgeAfterMs ?? HEDGE_AFTER_MS);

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
  const line = sectionLine({ section, attempts, ms: Date.now() - started });
  // A section written by its first choice at the first try is routine; anything else is worth noticing.
  if (succeeded && attempts.length === 1) console.log(line);
  else console.warn(line);
  return Date.now() - started;
}
export interface GenerateOptions {
  source: Source;
  voice: VoiceSettings;
  sections: readonly FormatId[];
  signal?: AbortSignal;
  emit: Emit;
  hedgeAfterMs?: number;
}

/** Stream every requested section in parallel. Returns per-section timings in ms. */
export async function generateSections({
  source,
  voice,
  sections,
  signal,
  emit,
  hedgeAfterMs,
}: GenerateOptions): Promise<Record<string, number>> {
  const transcript = toPromptTranscript(source.segments, source.hasTiming);
  const corpus = plainText(source.segments);
  const glossary = recoverTerms(corpus);
  const ctx: Context = {
    source,
    voice,
    system: buildSystemPrompt(voice),
    sourceBlock: buildSourceBlock(source.title, source.author, transcript, source.hasTiming, termsBlock(glossary)),
    plainBlock: buildSourceBlock(source.title, source.author, toPromptTranscript(source.segments, false), false, termsBlock(glossary)),
    corpus,
    index: indexCorpus(corpus, `${source.title} ${source.author} ${voice.speaker ?? ""}`),
    glossary,
    finished: new Map(),
    hedgeAfterMs,
    signal,
    emit,
  };

  const timings: Record<string, number> = {};
  await Promise.all(
    sections.map(async (section) => {
      timings[section] = await runSection(section, ctx);
    })
  );

  // Formats are written side by side, so they are only comparable once every one is done.
  const cross = crossFormatFlags(ctx);
  ctx.emit({ type: "flags", kind: "consistency", sections: [...ctx.finished.keys()], flags: cross });
  return timings;
}
