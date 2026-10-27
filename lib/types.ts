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

export const SECTION_IDS: readonly SectionId[] = [
  "hooks",
  "thread",
  "linkedin",
  "clips",
  "newsletter",
];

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
  /** The order of the week plan, as post ids. Absent until the user moves a day. */
  weekOrder?: string[];
}

export interface SectionPayloads {
  hooks: { thesis: string; hooks: Hook[] };
  thread: ThreadPost[];
  linkedin: string;
  clips: ClipMoment[];
  newsletter: string;
}

/** Newline-delimited JSON events sent from /api/generate. */
export type StreamEvent =
  | { type: "stage"; stage: string }
  | { type: "meta"; meta: SourceMeta }
  | {
      type: "section";
      section: SectionId;
      data: SectionPayloads[SectionId];
      final: boolean;
    }
  | { type: "section-error"; section: SectionId; error: string }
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
  /** Only (re)generate these sections. Defaults to all five. */
  sections?: SectionId[];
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
