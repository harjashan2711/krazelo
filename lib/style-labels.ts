import { AUDIENCES, TONES } from "@/lib/types";

// Plain-language names for the tone and audience options. Storage and prompts keep using the
// full strings in `TONES` and `AUDIENCES`, so saved preferences keep working.
export const TONE_INFO: Record<(typeof TONES)[number], { label: string; hint: string }> = {
  "Direct & High-Signal Editorial": { label: "Direct", hint: "Clear and tight, like a sharp newsletter." },
  "Founder Field Notes (First-Person)": { label: "Founder notes", hint: "First person: what you tried and learned." },
  "Contrarian Essayist": { label: "Contrarian", hint: "Pushes back on the obvious take." },
  "Technical Architecture Breakdown": { label: "Technical", hint: "How it works, step by step." },
  "Punchy Operator (Short Sentences)": { label: "Punchy", hint: "Short sentences. Result first." },
};

export const AUDIENCE_INFO: Record<(typeof AUDIENCES)[number], { label: string; hint: string }> = {
  "Founders, Builders & Operators": { label: "Founders & operators", hint: "People running a product or a team." },
  "Software Engineers & Designers": { label: "Engineers & designers", hint: "People who build and ship." },
  "Growth & Marketing Leaders": { label: "Growth & marketing", hint: "People who own pipeline and reach." },
  "Ambitious Students & Creators": { label: "Students & creators", hint: "People building an audience." },
};

export const toneLabel = (tone: string) => TONE_INFO[tone as keyof typeof TONE_INFO]?.label ?? tone;
export const audienceLabel = (audience: string) =>
  AUDIENCE_INFO[audience as keyof typeof AUDIENCE_INFO]?.label ?? audience;
