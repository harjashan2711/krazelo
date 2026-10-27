import type { Page } from "@playwright/test";
import {
  SAMPLE_ARTICLE,
  SAMPLE_CAPTIONS,
  SAMPLE_HOOKS,
  SAMPLE_LINKEDIN,
  SAMPLE_NEWSLETTER,
  SAMPLE_THESIS,
  SAMPLE_THREAD,
  SAMPLE_TIMELINE,
  SAMPLE_TRANSCRIPT,
  SAMPLE_YOUTUBE,
  sampleClips,
} from "../lib/mock-fixtures";
import { countWords } from "../lib/transcript";

const META = {
  sourceId: "yt:test",
  videoId: "dQw4w9WgXcQ",
  videoTitle: "A test talk",
  videoAuthor: "Test Channel",
  origin: "captions",
  hasTiming: true,
  usedShowNotesOnly: false,
  wordCount: countWords(SAMPLE_TRANSCRIPT),
  timeline: SAMPLE_TIMELINE,
  transcript: SAMPLE_TRANSCRIPT,
};

/** A complete, deterministic generation stream built from the sample fixtures. */
function streamBody(): string {
  const events = [
    { type: "stage", stage: "Reading the transcript" },
    { type: "meta", meta: META },
    { type: "stage", stage: "Drafting posts" },
    { type: "section", section: "hooks", data: { thesis: SAMPLE_THESIS, hooks: SAMPLE_HOOKS }, final: true },
    { type: "section", section: "thread", data: SAMPLE_THREAD, final: true },
    { type: "section", section: "linkedin", data: SAMPLE_LINKEDIN, final: true },
    { type: "section", section: "clips", data: sampleClips(), final: true },
    { type: "section", section: "newsletter", data: SAMPLE_NEWSLETTER, final: true },
    { type: "done", timings: { total: 4200 } },
  ];
  return events.map((e) => JSON.stringify(e)).join("\n") + "\n";
}

const EXTRAS = { article: SAMPLE_ARTICLE, youtube: SAMPLE_YOUTUBE, captions: SAMPLE_CAPTIONS } as const;

/** The stream for one added format, which is all the studio asks for when a format is added. */
function extraStreamBody(id: keyof typeof EXTRAS): string {
  const events = [
    { type: "stage", stage: "Reading the transcript" },
    { type: "meta", meta: META },
    { type: "section", section: id, data: EXTRAS[id], final: true },
    { type: "done", timings: { total: 900 } },
  ];
  return events.map((e) => JSON.stringify(e)).join("\n") + "\n";
}

/** Answers /api/generate and /api/source with the sample fixtures, and records generate requests. */
export async function mockGenerate(page: Page, requests: unknown[] = []) {
  await page.route("**/api/generate", (route) => {
    const body = route.request().postDataJSON() as { sections?: string[] };
    requests.push(body);
    const asked = body.sections?.length === 1 ? body.sections[0] : undefined;
    const extra = asked && asked in EXTRAS ? (asked as keyof typeof EXTRAS) : undefined;
    return route.fulfill({
      status: 200,
      contentType: "application/x-ndjson",
      body: extra ? extraStreamBody(extra) : streamBody(),
    });
  });
  // The paste-time prefetch is irrelevant to these flows.
  await page.route("**/api/source", (route) => route.fulfill({ json: { ready: true, title: "A test talk" } }));
}

