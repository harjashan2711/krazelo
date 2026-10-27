import { z } from "zod";
import type { FormatId } from "../types";

/** Settings that shape every section of one generation. */
export interface VoiceSettings {
  tone: string;
  audience: string;
  voiceSample: string;
  includeEmojis: boolean;
  /** Words and phrases the writer never uses. */
  avoidWords: string[];
  /** A closing line for the newsletter, used word for word. Empty for none. */
  signOff: string;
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

  return `You are ScriptMatrix, a ghostwriter who turns a spoken transcript into posts people actually want to read. Your posts are published under the speaker's name.

GROUNDING
- Use only what is in the transcript. Never invent names, numbers, quotes, or events.
- Every claim should point at a concrete name, number, example or moment from the source.
- Spoken language is messy; write the idea, not the stumbles.

WHOSE VOICE
- Write as the speaker, in the first person, for every format. Claim only the experiences, opinions and numbers the speaker states about themselves.
- When the speaker tells someone else's story (a company, an experiment, a historical figure), tell it in the third person and name the person.
- Pick this once and keep it the same across the whole set.

CRAFT
- Find the tension before writing: what was the problem, what turned it, what is the lesson? Lead with the most surprising or useful thing, not with the order the talk happened in.
- One idea per post and per paragraph. Say why it matters to the reader, not only what happened.
- Concrete nouns and active verbs. Vary sentence length: a long sentence, then a short one. Cut throat-clearing such as "So", "Well", "Basically", "It is important to".
- Numbers: write numerals with symbols and thousands separators, such as $50,000, $2 billion, 15%, 250,000 people. Never write "50000 dollars" or "2 billion dollar company". Keep every figure exactly as the speaker said it.
- Do not close with a generic engagement question ("What do you think?", "Agree?") or a request to comment, follow or repost.

STYLE
- ${voiceBlock}
- ${emojiRule}${voice.avoidWords.length ? `\n- Never use these words or phrases, which the writer avoids: ${voice.avoidWords.join(", ")}.` : ""}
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
    .describe("One sentence of at most 28 words stating the core argument, with one concrete fact from the source."),
  hooks: z
    .array(
      z.object({
        angle: z.enum(["Contrarian", "Data", "Story", "Mistake", "Direct"]),
        hook: z
          .string()
          .describe("A finished first line for a post, under 150 characters, specific, that leaves a gap the reader wants closed."),
      })
    )
    .describe("Five distinct opening hooks, each using a different angle."),
});

export function threadSchema(timed: boolean) {
  return z.object({
    posts: z.array(
      z.object({
        text: z
          .string()
          .describe(
            "One post under 250 characters, with no numbering prefix. May use a blank line between two or three short lines."
          ),
        ...(timed
          ? { sourceSec: z.number().describe("Integer second where this point is discussed.") }
          : {}),
      })
    ),
  });
}

export const linkedinSchema = z.object({
  post: z
    .string()
    .describe("The complete LinkedIn post: 1,100 to 1,700 characters, short paragraphs separated by blank lines, none over 350 characters."),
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
  subject: z.string().describe("Email subject line, under 55 characters, specific, no emoji."),
  body: z
    .string()
    .describe("190 to 260 words in 3 or 4 short paragraphs separated by blank lines, written to the reader as 'you'."),
  takeaways: z
    .array(z.string())
    .describe("Exactly three bullets, each an action or rule the reader can use, starting with a verb."),
});

export const articleSchema = z.object({
  title: z.string().describe("A specific headline under 70 characters, with no subtitle after a colon."),
  body: z
    .string()
    .describe("Markdown, 700 to 1,000 words: an opening paragraph, 3 to 5 sections under ## headings, one block-quote pull quote, a short close."),
});

export function youtubeSchema(timed: boolean) {
  return z.object({
    description: z
      .string()
      .describe("Two short paragraphs, under 900 characters in total. The first sentence is under 150 characters and says what a viewer gets."),
    ...(timed
      ? {
          chapters: z
            .array(
              z.object({
                sec: z.number().describe("Integer second where the chapter begins."),
                title: z.string().describe("Specific, sentence case, under 50 characters, without a timestamp."),
              })
            )
            .describe("6 to 12 chapters in order. The first is at second 0."),
        }
      : {}),
  });
}

export const captionsSchema = z.object({
  threads: z.string().describe("Under 450 characters, conversational, one idea."),
  bluesky: z.string().describe("Under 280 characters, one or two sentences, no hashtags."),
  instagram: z
    .string()
    .describe("A hook line, 2 to 4 short lines, a blank line, then 3 to 5 lowercase hashtags. Under 600 characters in total."),
});

// --- Section tasks -------------------------------------------------------------

export function taskFor(section: FormatId, timed: boolean, signOff = ""): string {
  switch (section) {
    case "hooks":
      return `Find the core thesis of this transcript and write five opening hooks for posts about it.
- The thesis is one sentence of at most 28 words.
- Each hook is a finished first line, under 150 characters, that a stranger would stop on. Prefer a surprising result, a specific number or a tension over a topic announcement. Do not simply copy a sentence from the transcript unless it already works as a hook.
- Each hook uses a different angle: Contrarian, Data, Story, Mistake, Direct.`;
    case "thread":
      return `Write an X (Twitter) thread of 7 to 9 posts that a stranger would read to the end.
- Post 1 is the hook, under 200 characters. State the surprising result, the tension or the promise in one sentence. It must work if it is the only post someone sees. Do not announce a thread ("Here is a thread", "A thread").
- Posts 2 to the second-to-last: one idea each, 160 to 245 characters. Each carries a concrete name, number or scene from the transcript and a reason to care. Where it helps, split a post into two or three short lines with a blank line between them. End each post so the next one reads as the answer or the next step.
- Last post: the takeaway in one plain sentence, then, if it fits, one thing to try. No hashtags, no "follow me", no "retweet if".
- Never exceed 250 characters in a post.
- Do NOT number the posts ("1/6") inside the text.${timed ? "\n- Set sourceSec to the integer second from the [123s] markers where that point was discussed." : ""}`;
    case "linkedin":
      return `Write one LinkedIn post of 1,100 to 1,700 characters, built to be skimmed on a phone.
- The first two lines together are under 200 characters and carry the hook, so they land before LinkedIn's "...see more" cutoff.
- Most paragraphs are one or two sentences. Use a one-sentence paragraph for each turn in the story. No paragraph is longer than 350 characters.
- Shape: the hook, the situation, the turn, what changed (with a number from the transcript), then the lesson in one plain sentence.
- Close with a plain final line, or with one specific question about a detail from this talk that the reader can answer from their own work. Never "What do you think?", "Agree?" or a request to comment.`;
    case "clips":
      return `Pick the 4 strongest standalone moments for short video clips.${timed ? "\n- startSec is the integer second from the [123s] markers where the moment begins." : ""}
- headline: a caption hook under 75 characters.
- quote: one or two sentences copied EXACTLY from the transcript, word for word.`;
    case "article":
      return `Write a blog article of 700 to 1,000 words from this talk, in the first person as the speaker.
- title: specific, under 70 characters, with no subtitle after a colon.
- body, in Markdown: open with a paragraph that states the tension or the surprising result. Then 3 to 5 sections, each under a ## heading that says something specific (never "Introduction" or "Conclusion"). Short paragraphs. Concrete names, numbers and scenes from the transcript.
- Include exactly one pull quote as a Markdown block quote (a line that starts with "> "), copied word for word from the transcript.
- End with a short closing paragraph that says what to do or think differently. Do not write "In conclusion".
- Do not repeat the title as a heading inside the body.`;
    case "youtube":
      return `Write a YouTube description and chapters for this video.
- description: two short paragraphs, under 900 characters in total. The first sentence is under 150 characters because it is what shows in search, and it says what a viewer gets. No hashtags, no "like and subscribe", no links of any kind.${timed ? "\n- chapters: 6 to 12, in order through the talk, each with the integer second from the [123s] markers where it begins. The first chapter is at second 0. Titles are specific, in sentence case, under 50 characters, and do not contain the timestamp." : ""}`;
    case "captions":
      return `Write three captions for this talk, each shaped for its platform.
- threads: under 450 characters, conversational, one idea, ending on a plain line.
- bluesky: under 280 characters, one or two sentences, no hashtags.
- instagram: a first line under 125 characters that works as a hook, then 2 to 4 short lines, then a blank line, then 3 to 5 lowercase hashtags specific to the topic (not generic ones such as #motivation). Under 600 characters in total.
- Do not reuse the same sentence in more than one caption.`;
    case "newsletter":
      return `Write a newsletter dispatch the reader will finish.
- subject: under 55 characters, specific, honest curiosity. No clickbait, no emoji.
- body: 190 to 260 words in 3 or 4 short paragraphs separated by blank lines. Paragraph 1 opens on a concrete moment or claim from the talk. Paragraph 2 says what happened or what the speaker argued, with names and numbers. Paragraph 3 says why it matters to the reader. A final short paragraph gives one thing to try this week. Address the reader as "you".
- takeaways: exactly three bullets. Each is an action or a rule, starts with a verb, and does not repeat a sentence from the body.${signOff ? `\n- End the body with this sign-off on its own last line, exactly as written: "${signOff}"` : ""}`;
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
Keep every concrete fact. Write numbers as numerals with symbols ($50,000, 15%), never "50000 dollars". Never use "In today's", "Let's dive in", "game-changer", "It's not X, it's Y", delve, tapestry, pivotal, underscore or unlock.
${lengthRule}
Return only the rewritten text.

TEXT:
${text}`;
}
