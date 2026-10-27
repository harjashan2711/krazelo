import { z } from "zod";
import type { SectionId } from "../types";

/** Settings that shape every section of one generation. */
export interface VoiceSettings {
  tone: string;
  audience: string;
  voiceSample: string;
  includeEmojis: boolean;
}

// The system prompt and transcript block are byte-identical across all five sections of a
// request. Gemini caches a shared prefix automatically, so sections 2-5 start faster and cost less.
export function buildSystemPrompt(voice: VoiceSettings): string {
  const voiceBlock = voice.voiceSample
    ? `VOICE: Match this writer's sentence length, cadence and word choice closely:\n"""${voice.voiceSample}"""\nKeep it relevant for ${voice.audience}.`
    : `VOICE: ${voice.tone}. Readers: ${voice.audience}.`;
  const emojiRule = voice.includeEmojis
    ? "Use at most one deliberate emoji per item."
    : "Do not use emojis.";

  return `You are ScriptMatrix, a ghostwriter who turns a spoken transcript into posts people actually want to read.

GROUNDING
- Use only what is in the transcript. Never invent names, numbers, quotes, or events.
- Every claim should point at a concrete name, number, example or moment from the source.
- Spoken language is messy; write the idea, not the stumbles.

STYLE
- ${voiceBlock}
- ${emojiRule}
- Never use stock AI openers or phrases: "In today's...", "Let's dive in", "game-changer", "here's the kicker", "in a world where".
- Never use "It's not X, it's Y" contrasts or lists of three adjectives for padding.
- Never use the words: delve, tapestry, pivotal, underscore, unlock, testament, beacon, symphony.
- No abstract, pseudo-profound lines. Say the specific thing.`;
}

export function buildSourceBlock(
  title: string,
  author: string,
  transcript: string,
  hasTiming: boolean
): string {
  const timingNote = hasTiming
    ? "Timestamps appear as [123s 2:03] markers. When asked for a second, use the integer before the 's'."
    : "This source has no timestamps.";
  return `SOURCE
Title: ${title}
Speaker/channel: ${author}
${timingNote}

TRANSCRIPT
${transcript}`;
}

// --- Schemas -----------------------------------------------------------------

export const hooksSchema = z.object({
  thesis: z
    .string()
    .describe("One concrete sentence stating the core argument, with specific facts from the source."),
  hooks: z
    .array(
      z.object({
        angle: z.enum(["Contrarian", "Data", "Story", "Mistake", "Direct"]),
        hook: z.string().describe("The opening line, under 130 characters."),
      })
    )
    .describe("Five distinct opening hooks, each using a different angle."),
});

export function threadSchema(timed: boolean) {
  return z.object({
    posts: z.array(
      z.object({
        text: z.string().describe("One post, under 255 characters, with no numbering prefix."),
        ...(timed
          ? { sourceSec: z.number().describe("Integer second where this point is discussed.") }
          : {}),
      })
    ),
  });
}

export const linkedinSchema = z.object({
  post: z.string().describe("The complete LinkedIn post, with blank lines between short paragraphs."),
});

export function clipsSchema(timed: boolean) {
  return z.object({
    clips: z.array(
      z.object({
        ...(timed
          ? { startSec: z.number().describe("Integer second where the moment begins.") }
          : {}),
        headline: z.string().describe("Caption hook under 75 characters."),
        quote: z.string().describe("A verbatim one or two sentence quote, copied exactly from the transcript."),
      })
    ),
  });
}

export const newsletterSchema = z.object({
  subject: z.string().describe("Email subject line, under 60 characters."),
  body: z.string().describe("About 120 words of body copy."),
  takeaways: z.array(z.string()).describe("Exactly three concrete bullet points."),
});

// --- Section tasks -------------------------------------------------------------

export function taskFor(section: SectionId, timed: boolean): string {
  switch (section) {
    case "hooks":
      return `Find the core thesis of this transcript and write five opening hooks for posts about it.
Each hook must use a different angle: Contrarian, Data, Story, Mistake, Direct.`;
    case "thread":
      return `Write an X (Twitter) thread of 6 to 7 posts.
- Post 1 is the hook. It must stand alone and make someone want to read on.
- Every post carries a concrete specific: a name, a number or an example from the transcript.
- Each post stays under 255 characters.
- Do NOT number the posts ("1/6") inside the text.${timed ? "\n- Set sourceSec to the integer second from the [123s] markers where that point was discussed." : ""}`;
    case "linkedin":
      return `Write one complete LinkedIn post of 900 to 1,600 characters.
- The first two lines must total under 200 characters, so they land before LinkedIn's "...see more" cutoff.
- Short paragraphs separated by blank lines.
- Use concrete examples, numbers and names from the transcript.
- End with one grounded question, not a generic call to action.`;
    case "clips":
      return `Pick the 4 strongest standalone moments for short video clips.${timed ? "\n- startSec is the integer second from the [123s] markers where the moment begins." : ""}
- headline: a caption hook under 75 characters.
- quote: one or two sentences copied EXACTLY from the transcript, word for word.`;
    case "newsletter":
      return `Write a newsletter dispatch of about 120 words with a subject line and exactly three concrete takeaways.`;
  }
}

export function refinePrompt(
  kind: "x" | "linkedin",
  text: string,
  instruction: string,
  voiceSample: string
): string {
  const voiceRule = voiceSample.trim()
    ? `Match the rhythm and sentence structure of this voice sample:\n"""${voiceSample.trim()}"""`
    : "Use a direct, concrete, human voice.";
  const lengthRule =
    kind === "x"
      ? "Keep it under 260 characters. Do not add numbering like 1/N."
      : "Keep clean paragraph breaks and keep the first two lines under 200 characters.";
  return `Rewrite the text below according to this instruction: "${instruction}".
${voiceRule}
Keep every concrete fact. Never use "In today's", "Let's dive in", "game-changer", "It's not X, it's Y", delve, tapestry, pivotal, underscore or unlock.
${lengthRule}
Return only the rewritten text.

TEXT:
${text}`;
}
