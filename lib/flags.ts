// Which flags are still worth showing. A flag names the sentence it was raised on; if the person
// edits that sentence away, or says to keep it, the flag goes with it.

import type { Campaign, FormatId, TextFlag } from "./types";

export const flagKey = (f: TextFlag) => `${f.section}:${f.index ?? ""}:${f.sentence}`;

/** The text a flag points into right now, including edits made since it was raised. */
export function currentText(c: Campaign, section: FormatId, index?: number): string {
  switch (section) {
    case "hooks":
      if (index === undefined) return [c.thesis, ...c.hooks.map((h) => h.hook)].join("\n");
      return c.hooks[index]?.hook ?? "";
    case "thread":
      if (index === undefined) return c.thread.map((p) => p.text).join("\n");
      return c.thread[index]?.text ?? "";
    case "linkedin":
      return c.linkedin;
    case "newsletter":
      return c.newsletter;
    case "article":
    case "youtube":
    case "captions":
      return c.extras?.[section] ?? "";
    default:
      return "";
  }
}

export function activeFlags(c: Campaign): TextFlag[] {
  const dismissed = new Set(c.dismissedFlags ?? []);
  return (c.flags ?? []).filter((f) => !dismissed.has(flagKey(f)) && currentText(c, f.section, f.index).includes(f.sentence));
}

/** The flags that make a line "need a look". Minor notes are shown in place but not counted. */
export const needsLook = (flags: TextFlag[]) => flags.filter((f) => f.severity === "high");

export const SECTION_LABEL: Record<FormatId, string> = {
  hooks: "Hooks",
  thread: "Thread",
  linkedin: "LinkedIn",
  clips: "Clips",
  newsletter: "Newsletter",
  article: "Article",
  youtube: "YouTube",
  captions: "Captions",
};

export const REASON_LABEL: Record<TextFlag["reason"], string> = {
  number: "Number not in the talk",
  authority: "Source not in the talk",
  reader: "Claim about the reader",
  "unseen-name": "Name not in the talk",
  generalisation: "Sweeping claim",
  "low-support": "Not much support in the talk",
  count: "Count does not match",
  "cross-format": "Formats disagree",
  "speaker-story": "Speaker's story told as yours",
  timestamp: "Time marker in the text",
};
