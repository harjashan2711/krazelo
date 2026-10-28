// Whose video the posts come from. Writing a speaker's own story as the poster's is the worst slip
// the tool can make, so the default leans to "someone else's" and the person can flip it.

import type { Perspective } from "./types";
import { splitSentences } from "./claims";

export interface PerspectiveInput {
  /** The channel the video is on, or "Direct source" for a pasted transcript. */
  channel: string;
  displayName: string;
  /** Brand kit: the channel or name the person publishes under. */
  brandChannel: string;
  /** Earlier work, newest first. Only choices the person made themselves count. */
  history: Array<{ videoAuthor: string; perspective?: Perspective; perspectiveSource?: "user" | "auto" }>;
}

export type PerspectiveReason = "remembered" | "brand" | "default";

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Same name, allowing "Dana Okafor" and "Dana Okafor Talks". Short names must match exactly. */
export function sameName(a: string, b: string): boolean {
  const x = squash(a);
  const y = squash(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  return short.length >= 6 && long.includes(short);
}

export function resolvePerspective(input: PerspectiveInput): { perspective: Perspective; reason: PerspectiveReason } {
  const channel = input.channel.trim();
  if (channel) {
    const remembered = input.history.find(
      (c) => c.perspectiveSource === "user" && c.perspective && sameName(c.videoAuthor, channel)
    );
    if (remembered?.perspective) return { perspective: remembered.perspective, reason: "remembered" };
  }

  const mine = [input.brandChannel, input.displayName === "Your Name" ? "" : input.displayName];
  if (channel && mine.some((name) => sameName(name, channel))) return { perspective: "own", reason: "brand" };

  // Anything else, a pasted transcript included, is someone else's until the person says otherwise.

  return { perspective: "other", reason: "default" };
}

// --- Detecting a story told in the wrong person ------------------------------------------

// "I" is only the pronoun when capitalised; the other words are matched in any case ("My father…").
const FIRST_PERSON = /\bI(?:['’](?:m|ve|d|ll))?\b|\b(?:[Mm]e|[Mm]y|[Mm]ine|[Mm]yself)\b/;
const QUOTED = /[“"][^”"]*[”"]/g;
// Uses of "I" that are not someone speaking: the letter in an acronym ("The I is integrity"), words
// quoted after a speech verb ("say I love you"), and that stock phrase itself.
const NOT_A_SPEAKER =
  /\b[A-Z](?:,?\s+(?:(?:or|and)\s+)?[A-Z])+\b|\bI(?=\s+(?:is|stands|for)\b)|\b(?:say|says|said|saying|call|calls|called)\s+I\b|\bI love you\b/g;

const stems = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .replace(/[^a-z\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 3)
      .map((w) => w.replace(/(?:ing|ed|es|s)$/, ""))
  );

/**
 * Sentences in a post that tell the speaker's own first-person story as the poster's. A first-person
 * line that only frames the video ("worth ten minutes") is fine; one that repeats what the speaker
 * said about themselves is not. Quoted words are the speaker's and are left alone.
 */
export function findPovLeaks(text: string, transcript: string): string[] {
  const speakerStories = splitSentences(transcript)
    .filter((s) => FIRST_PERSON.test(s))
    .map(stems);
  if (speakerStories.length === 0) return [];

  const leaks: string[] = [];
  for (const sentence of splitSentences(text)) {
    const outsideQuotes = sentence.replace(QUOTED, " ").replace(NOT_A_SPEAKER, " ");
    if (!FIRST_PERSON.test(outsideQuotes)) continue;
    const mine = stems(outsideQuotes);
    if (mine.size < 2) continue;
    const mirrors = speakerStories.some((story) => {
      let shared = 0;
      for (const w of mine) if (story.has(w)) shared++;
      return shared >= 3 && shared / mine.size >= 0.55;
    });
    if (mirrors) leaks.push(sentence);
  }
  return leaks;
}
