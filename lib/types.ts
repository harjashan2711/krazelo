// Shared types and constants. Imported by both the server pipeline and the client UI.

export const TONES = [
  "Direct & High-Signal Editorial",
  "Founder Field Notes (First-Person)",
  "Contrarian Essayist",
  "Technical Architecture Breakdown",
  "Punchy Operator (Short Sentences)",
] as const;

export const AUDIENCES = [
  "Founders, Builders & Operators",
  "Software Engineers & Designers",
  "Growth & Marketing Leaders",
  "Ambitious Students & Creators",
] as const;

export type Tone = (typeof TONES)[number];
export type Audience = (typeof AUDIENCES)[number];

export type Verification = "Verified" | "Paraphrased" | "Not found";

export type SectionId = "hooks" | "thread" | "linkedin" | "clips" | "newsletter";

/** Formats written on request, after the first five, so the default run stays quick. */
export type ExtraId = "article" | "youtube" | "captions";
export const EXTRA_IDS: readonly ExtraId[] = ["article", "youtube", "captions"];
/** Anything the generator can write. */
export type FormatId = SectionId | ExtraId;

export const SECTION_IDS: readonly SectionId[] = [
  "hooks",
  "thread",
  "linkedin",
  "clips",
  "newsletter",
];

/** Whose video the posts are written from: the user's own, or someone else's that they are sharing. */
export type Perspective = "own" | "other";

/** A sentence in a finished post that the transcript does not back up, or that contradicts another post. */
export interface TextFlag {
  kind: "claim" | "consistency";
  section: FormatId;
  /** Which post of the section: the thread post or the hook. Absent for a single block of text. */
  index?: number;
  /** The sentence as written. Edits that change it also remove the flag. */
  sentence: string;
  reason:
    | "number"
    | "authority"
    | "reader"
    | "unseen-name"
    | "generalisation"
    | "low-support"
    | "count"
    | "cross-format"
    | "speaker-story"
    | "timestamp";
  detail: string;
  severity: "high" | "low";
}

export interface TranscriptSegment {
  sec: number;
  text: string;
}

export interface Timeline {
  durationSec: number;
  density: number[];
}

export interface Hook {
  angle: string;
  hook: string;
}

export interface ThreadPost {
  text: string;
  sourceSec?: number;
}

export interface ClipMoment {
  startSec: number;
  timestamp: string;
  headline: string;
  quote: string;
  verification: Verification;
}

export type SourceOrigin = "cache" | "captions" | "supadata" | "gemini" | "paste";

/** What the server learned about the source before drafting. */
export interface SourceMeta {
  sourceId: string;
  videoId: string;
  videoTitle: string;
  videoAuthor: string;
  origin: SourceOrigin;
  hasTiming: boolean;
  usedShowNotesOnly: boolean;
  wordCount: number;
  timeline?: Timeline;
  /** First chunk of the transcript, used for the hover excerpt on the Source Strip. */
  transcript: TranscriptSegment[];
}

/** One saved generation. Every field except the identity ones can be edited by the user. */
export interface Campaign {
  id: string;
  createdAt: string;
  youtubeUrl: string;
  videoId: string;
  videoTitle: string;
  videoAuthor: string;
  origin?: SourceOrigin;
  hasTiming?: boolean;
  usedShowNotesOnly?: boolean;
  timeline?: Timeline;
  transcript?: TranscriptSegment[];
  tone: string;
  audience?: string;
  thesis: string;
  hooks: Hook[];
  thread: ThreadPost[];
  linkedin: string;
  clips: ClipMoment[];
  newsletter: string;
  perspective?: Perspective;
  /** Who the speaker is, when the video is someone else's and the person said so. */
  speaker?: string;
  /** "user" when the person chose the perspective, "auto" when it was worked out. */
  perspectiveSource?: "user" | "auto";
  /** Sentences that need a look, found when each section finished. */
  flags?: TextFlag[];
  /** Flags the person chose to keep, as `section:index:sentence`. */
  dismissedFlags?: string[];
  /** Sections that a lighter model wrote because the main one was out of allowance or unavailable. */
  degraded?: SectionId[];
  /** The order of the week plan, as post ids. Absent until the user moves a day. */
  weekOrder?: string[];
  /** Formats added after the first run: the article, the YouTube description, the captions. */
  extras?: Partial<Record<ExtraId, string>>;
}

export interface SectionPayloads {
  hooks: { thesis: string; hooks: Hook[] };
  thread: ThreadPost[];
  linkedin: string;
  clips: ClipMoment[];
  newsletter: string;
  article: string;
  youtube: string;
  captions: string;
}

/** Newline-delimited JSON events sent from /api/generate. */
export type StreamEvent =
  | { type: "stage"; stage: string }
  | { type: "meta"; meta: SourceMeta }
  | {
      type: "section";
      section: FormatId;
      data: SectionPayloads[FormatId];
      final: boolean;
    }
  | { type: "section-error"; section: FormatId; error: string }
  /** Sentences in finished sections that need a look. Replaces earlier flags of the same kind for those sections. */
  | { type: "flags"; kind: TextFlag["kind"]; sections: FormatId[]; flags: TextFlag[] }
  /** A section was written by a lighter model than the one meant for it. */
  | { type: "notice"; code: "lighter-model"; sections: FormatId[]; reason: "daily-limit" | "unavailable" }
  | { type: "error"; error: string; needsTranscript?: boolean }
  | { type: "done"; timings: Record<string, number> };

export interface VoiceProfile {
  id: string;
  name: string;
  sample: string;
}

export type GenerateRequest = {
  youtubeUrl?: string;
  pastedTranscript?: string;
  /** Re-use a transcript the server already holds (set when regenerating a section). */
  sourceId?: string;
  tone?: string;
  audience?: string;
  voiceSample?: string;
  includeEmojis?: boolean;
  /** Whose video this is. Absent means the writer's own (older clients). */
  perspective?: Perspective;
  /** The speaker's name when the video is someone else's. */
  speaker?: string;
  /** Brand kit settings that shape the writing. */
  brand?: { avoidWords?: string; signOff?: string };
  /** Only (re)generate these sections. Defaults to the first five. */
  sections?: FormatId[];
};

export function emptyCampaign(partial: Partial<Campaign> = {}): Campaign {
  return {
    id: partial.id ?? crypto.randomUUID(),
    createdAt: partial.createdAt ?? new Date().toISOString(),
    youtubeUrl: "",
    videoId: "",
    videoTitle: "",
    videoAuthor: "",
    tone: TONES[0],
    thesis: "",
    hooks: [],
    thread: [],
    linkedin: "",
    clips: [],
    newsletter: "",
    ...partial,
  };
}
