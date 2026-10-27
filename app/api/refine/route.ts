import { generateText } from "ai";
import { NextResponse } from "next/server";
import { z } from "zod";
import { stripThreadNumbering } from "@/lib/format";
import { fastThinking, hasApiKey, isMockMode, modelChain, modelFor } from "@/lib/server/models";
import { refinePrompt } from "@/lib/server/prompts";
import { clientKey, rateLimit } from "@/lib/server/ratelimit";

export const maxDuration = 60;

const bodySchema = z.object({
  kind: z.enum(["x", "linkedin"]),
  text: z.string().min(1).max(4_000),
  instruction: z.string().trim().min(1).max(300),
  voiceSample: z.string().max(2_500).optional(),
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
  const { kind, text, instruction, voiceSample = "" } = parsed.data;

  if (isMockMode()) {
    return NextResponse.json({ text: `${text.trim()} (${instruction.toLowerCase()})` });
  }
  if (!hasApiKey()) {
    return NextResponse.json({ error: "GOOGLE_GENERATIVE_AI_API_KEY is missing." }, { status: 500 });
  }

  let lastError = "Couldn't rewrite this. Try again.";
  for (const id of modelChain("writer")) {
    try {
      const result = await generateText({
        model: modelFor(id),
        prompt: refinePrompt(kind, text, instruction, voiceSample),
        providerOptions: fastThinking(id),
        maxRetries: 0,
        timeout: { totalMs: 25_000 },
        abortSignal: req.signal,
      });
      const cleaned = stripThreadNumbering(result.text.trim().replace(/^["“]|["”]$/g, ""));
      if (cleaned) return NextResponse.json({ text: cleaned });
    } catch (err) {
      if (err instanceof Error && /quota|429|exhausted/i.test(err.message)) {
        lastError = "The AI service is busy. Try again in a minute.";
      }
    }
  }
  return NextResponse.json({ error: lastError }, { status: 502 });
}
