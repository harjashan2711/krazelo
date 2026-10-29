import { PRODUCT_NAME } from "../site";
import { z } from "zod";
import type { FormatId, Perspective } from "../types";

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
  /** Whose video this is. Absent means the writer's own. */
  perspective?: Perspective;
  /** The speaker's name when the video is someone else's. Empty when not known. */
  speaker?: string;
}

/** Whose name the posts go out under. The first thing the model reads, so it has to agree with the voice rules. */
function publishedAs(voice: VoiceSettings): string {
  if (voice.perspective !== "other") return "Your posts are published under the speaker's name.";
  const who = voice.speaker?.trim();
  return `The posts go out under the name of the person sharing ${who ? `${who}'s` : "someone else's"} talk, not under the speaker's name. The speaker's words and stories stay the speaker's.`;
}

/** Tones that ask for the first person ("Founder Field Notes (First-Person)"). */
const asksForFirstPerson = (tone: string) => /first-person/i.test(tone);

/** The part of the system prompt that says who is speaking, which changes with whose video it is. */
function whoseVoice(voice: VoiceSettings): string {
  if (voice.perspective !== "other") {
    return `WHOSE VOICE
- Write as the speaker, in the first person, for every format. Claim only the experiences, opinions and numbers the speaker states about themselves.
- When the speaker tells someone else's story (a company, an experiment, a historical figure), tell it in the third person and name the person.
- Pick this once and keep it the same across the whole set.`;
  }
  const who = voice.speaker?.trim();
  const name = who || "the speaker";
  const intro = who
    ? `This is ${who}'s video, shared by a different person. The speaker is ${who}.`
    : `This is someone else's video, shared by a different person. Name the speaker as the title or the transcript introduces them; if they are never named, write "the speaker".`;
  return `WHOSE VOICE
- ${intro} Write attributed commentary: "${name} says…", "${name}'s point:…". Do not guess the speaker's pronouns; repeat the name or write "the speaker".
- Never tell ${name}'s own experiences, family, clients, company or results in the first person (I, my, we, our). Their stories are theirs: attribute them, or quote their exact words.
- Do not invent a personal story, result or opinion for the person posting. A short framing line is fine ("worth ten minutes"); a claimed experience is not.
- Example. Not: "I rebuilt the pipeline in a weekend." Write: "${name} rebuilt the pipeline in a weekend." Not: "My mother said it was dreadful." Write: "${name} remembers a parent calling it dreadful."${
    asksForFirstPerson(voice.tone)
      ? `\n- The tone asks for the first person. Use it only for the sharer's own reactions to the talk ("I think", "what stayed with me"), never for what ${name} did, lived or said about themselves.`
      : ""
  }
- Pick this once and keep it the same across the whole set.`;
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

  return `You are ${PRODUCT_NAME}, a ghostwriter who turns a spoken transcript into posts people actually want to read. ${publishedAs(voice)}

GROUNDING
- Use only what is in the transcript. Never invent names, numbers, quotes, or events.
- Every claim should point at a concrete name, number, example or moment from the source.
- Spoken language is messy; write the idea, not the stumbles.
- Time markers such as [25s 0:25] only say where something was said. They are not facts about the video. Never write seconds, minutes or a timestamp in any post ("At 25 seconds…", "(0:25)"), and mention how long something took only when the speaker says so.

${whoseVoice(voice)}

CLAIMS
- Add no facts, studies, statistics, named experts or institutions that are not in the transcript. Write "research shows" or "studies show" only when the speaker cites research for that same point.
- Do not say what the reader is doing, feeling or about to do right now, and do not generalise about people or brains unless the speaker did.
- If you state a number of items ("seven habits"), list exactly that many in the same post, or do not state the number.
- Keep names, brands and acronyms exactly as the transcript and the TERMS list write them.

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
  hasTiming: boolean,
  /** The TERMS block from lib/terms.ts, or an empty string. */
  terms = ""
): string {
  const timingNote = hasTiming
    ? "Timestamps appear as [123s 2:03] markers. They are for the sourceSec and startSec fields only: when asked for a second, use the integer before the 's'. Never put a marker, or a time taken from one, in the text you write."
    : "This source has no timestamps.";
  return `SOURCE
Title: ${title}
Speaker/channel: ${author}
${timingNote}

${terms}TRANSCRIPT
${transcript}`;
}

/** The sections that place something in the video, and so are shown the time markers. The rest read plain text. */
export const SECTIONS_WITH_TIMING: readonly FormatId[] = ["thread", "clips", "youtube"];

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

const angleField = z
  .string()
  .describe("One sentence: the single argument this piece makes, written before the piece. Never repeated in it.");

export function threadSchema(timed: boolean) {
  return z.object({
    angle: angleField,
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
  angle: angleField,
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
  angle: angleField,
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

export function taskFor(section: FormatId, timed: boolean, signOff = "", perspective: Perspective = "own"): string {
  const own = perspective === "own";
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
- First decide the one idea from the talk you would argue for, and write the post around it. Open with that opinion or a result, never with a definition. Do not write a list of definitions ("Term: it means…"); where the talk lists things, give each a line with what it costs the reader, and keep the count exact.
- Shape: the hook, the situation, the turn, what changed (with a number from the transcript), then the takeaway as a stance in one plain sentence.
- Close with a plain final line, or with one specific question about a detail from this talk that the reader can answer from their own work. Never "What do you think?", "Agree?" or a request to comment.`;
    case "clips":
      return `Pick the 4 strongest standalone moments for short video clips.${timed ? "\n- startSec is the integer second from the [123s] markers where the moment begins." : ""}
- headline: a caption hook under 75 characters.
- quote: one or two sentences copied EXACTLY from the transcript, word for word.`;
    case "article":
      return `Write a blog article of 700 to 1,000 words from this talk, ${own ? "in the first person as the speaker" : "as attributed commentary on the speaker's talk, never in the first person as the speaker"}.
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
- subject: under 55 characters. It names the specific thing the reader gets (a number, a name or a tension), not a topic. No clickbait, no emoji.
- body: 190 to 260 words in 3 or 4 short paragraphs separated by blank lines. ${own ? "Paragraph 1 is a personal intro in the writer's own voice: why this talk stuck, in one or two sentences." : "Paragraph 1 is a short intro on why this talk is worth the reader's time. Do not claim a personal story or result for the person sending it."} Paragraph 2 says what the speaker argued, with names and numbers. Paragraph 3 says why it matters to the reader. A final short paragraph offers one experiment to try this week, framed as "Try…" and never "you must" or "you should". Write it as a note to one reader, not an essay.
- takeaways: exactly three bullets. Each is an action or a rule, starts with a verb, and does not repeat a sentence from the body.${signOff ? `\n- End the body with this sign-off on its own last line, exactly as written: "${signOff}"` : ""}`;
  }
}

/** Fix flagged sentences using only the passages of the transcript that bear on them. */
export function groundPrompt(
  kind: "x" | "linkedin",
  text: string,
  problems: Array<{ sentence: string; detail: string }>,
  passages: string[],
  voiceSample: string
): string {
  const lengthRule =
    kind === "x"
      ? "Keep it under 260 characters. Do not add numbering like 1/N."
      : "Keep clean paragraph breaks and the same overall length.";
  const voice = voiceSample.trim() ? `Match the rhythm of this voice sample where you rewrite:\n"""${voiceSample.trim()}"""\n` : "";
  return `Fix the problems listed below in the text. The evidence is the transcript passages below, and nothing else.
- Rewrite each flagged sentence so it says only what the passages support. If nothing in them supports it, remove the sentence.
- For a count that does not match, list every item the passages name, and state the count the passages state.
- If a problem says a sentence retells the speaker's own story as the poster's, rewrite it as attributed commentary: third person, naming the speaker or writing "the speaker", with the same facts.
- Change nothing else: every other sentence, line break and list marker stays exactly as it is.
- Add no fact, source, name or number that the passages do not contain.
${lengthRule}
${voice}Return only the full corrected text.

PROBLEMS
${problems.map((p, i) => `${i + 1}. "${p.sentence}" (${p.detail})`).join("\n")}

TRANSCRIPT PASSAGES
${passages.map((p) => `- ${p}`).join("\n")}

TEXT
${text}`;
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
