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

/** Answers the next /api/generate calls with one section, as a regenerate of that section gets. */
export async function mockSection(page: Page, section: string, data: unknown) {
  await page.unroute("**/api/generate");
  const events = [
    { type: "stage", stage: "Drafting posts" },
    { type: "meta", meta: META },
    { type: "section", section, data, final: true },
    { type: "done", timings: { total: 900 } },
  ];
  await page.route("**/api/generate", (route) =>
    route.fulfill({ status: 200, contentType: "application/x-ndjson", body: events.map((e) => JSON.stringify(e)).join("\n") + "\n" })
  );
}

/**
 * Every visible link and control whose 44 by 44 touch square, centred on it, is not all its own
 * (too small, or a neighbour's area on top). A control inside its label is tapped through the label.
 */
export async function smallTapTargets(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const sel = 'a[href], button, [role="tab"], [role="slider"], input:not([type="hidden"]), select, textarea, summary, [tabindex="0"]';
    const targets = [...document.querySelectorAll<HTMLElement>(sel)].filter((el) => {
      const r = el.getBoundingClientRect();
      return (
        r.width > 2 &&
        r.height > 2 &&
        getComputedStyle(el).visibility !== "hidden" &&
        !(el as HTMLButtonElement).disabled &&
        !el.closest("[aria-hidden='true'], [hidden], [inert]") &&
        !(el.closest("details:not([open])") && el.tagName !== "SUMMARY")
      );
    });
    const failed: string[] = [];
    for (const found of targets) {
      const el = (found.tagName === "INPUT" && found.closest("label")) || found;
      el.scrollIntoView({ block: "center" });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      let ok = true;
      for (const dx of [-21, 0, 21])
        for (const dy of [-21, 0, 21]) {
          const x = cx + dx;
          const y = cy + dy;
          if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
          const hit = document.elementFromPoint(x, y);
          if (!hit || !(hit === el || el.contains(hit) || (el.id && hit.closest(`label[for="${el.id}"]`)))) ok = false;
        }
      if (!ok) failed.push(`${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 40)}"`);
    }
    return failed;
  });
}

/** The post text boxes showing a scrollbar instead of their whole text. */
export async function clippedTextBoxes(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll("textarea")]
      .filter((t) => t.offsetParent && t.scrollHeight > t.clientHeight + 1)
      .map((t) => `${t.getAttribute("aria-label")} ${t.clientHeight}/${t.scrollHeight}`)
  );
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

