import { generateText } from "ai";
import { NextResponse } from "next/server";
import { z } from "zod";
import { stripThreadNumbering } from "@/lib/format";
import { classifyFailure, describeError, explainFailure } from "@/lib/server/errors";
import {
  fastThinking,
  hasApiKey,
  isMockMode,
  markModelExhausted,
  markModelFailure,
  markModelSuccess,
  modelChain,
  modelFor,
  orderByHealth,
} from "@/lib/server/models";
import { topPassages } from "@/lib/claims";
import { groundPrompt, refinePrompt } from "@/lib/server/prompts";
import { getCachedSource } from "@/lib/server/source";
import { clientKey, rateLimit } from "@/lib/server/ratelimit";

export const maxDuration = 60;

const bodySchema = z.object({
  kind: z.enum(["x", "linkedin"]),
  text: z.string().min(1).max(12_000),
  instruction: z.string().trim().min(1).max(300),
  voiceSample: z.string().max(2_500).optional(),
  /** Fix flagged sentences from the transcript the server still holds. */
  ground: z
    .object({
      sourceId: z.string().max(80),
      problems: z.array(z.object({ sentence: z.string().max(600), detail: z.string().max(300) })).min(1).max(6),
    })
    .optional(),
});

export async function POST(req: Request) {
  const limit = rateLimit(`ref:${clientKey(req)}`, 40, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: `Too many requests. Try again in ${limit.retryAfterSec} seconds.` },
      { status: 429 }
    );
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Provide text and an instruction." }, { status: 400 });
  }
  const { kind, text, instruction, voiceSample = "", ground } = parsed.data;

  // A grounded rewrite is only as good as the transcript behind it, and the server keeps that for hours.
  let prompt = "";
  if (ground) {
    const source = isMockMode() ? undefined : getCachedSource(ground.sourceId);
    if (!source && !isMockMode()) {
      return NextResponse.json({ error: "The transcript is no longer available. Start a new video to fix this." }, { status: 409 });
    }
    const lines = source?.segments.map((s) => s.text) ?? [];
    const passages = [...new Set(ground.problems.flatMap((p) => topPassages(p.sentence, lines, 4)))];
    prompt = groundPrompt(kind, text, ground.problems, passages, voiceSample);
  }

  if (isMockMode()) {
    return NextResponse.json({ text: `${text.trim()} (${instruction.toLowerCase()})` });
  }
  if (!hasApiKey()) {
    return NextResponse.json({ error: "GOOGLE_GENERATIVE_AI_API_KEY is missing." }, { status: 500 });
  }

  const failures: string[] = [];
  for (const id of orderByHealth(modelChain("writer"))) {
    try {
      const result = await generateText({
        model: modelFor(id),
        prompt: prompt || refinePrompt(kind, text, instruction, voiceSample),
        providerOptions: fastThinking(id),
        maxRetries: 0,
        timeout: { totalMs: 25_000 },
        abortSignal: req.signal,
      });
      const cleaned = stripThreadNumbering(result.text.trim().replace(/^["“]|["”]$/g, ""));
      if (cleaned) {
        markModelSuccess(id);
        return NextResponse.json({ text: cleaned });
      }
    } catch (err) {
      if (req.signal.aborted) break;
      const message = describeError(err);
      if (classifyFailure(message) === "daily-quota") markModelExhausted(id);
      else markModelFailure(id);
      failures.push(message);
    }
  }
  // "The daily limit" and "busy for a minute" call for different things from the person.
  const friendly = explainFailure(failures);
  return NextResponse.json(
    { error: friendly === "This section could not be generated. Try again." ? "Couldn't rewrite this. Try again." : friendly },
    { status: 502 }
  );
}
