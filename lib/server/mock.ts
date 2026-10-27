import {
  SAMPLE_ARTICLE,
  SAMPLE_AUTHOR,
  SAMPLE_CAPTIONS,
  SAMPLE_HOOKS,
  SAMPLE_LINKEDIN,
  SAMPLE_NEWSLETTER,
  SAMPLE_THESIS,
  SAMPLE_THREAD,
  SAMPLE_TIMELINE,
  SAMPLE_TITLE,
  SAMPLE_TRANSCRIPT,
  SAMPLE_YOUTUBE,
  sampleClips,
} from "../mock-fixtures";
import { countWords } from "../transcript";
import type { FormatId, SectionPayloads, SourceMeta, StreamEvent } from "../types";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Reveal text a few words at a time so the UI can be checked against a realistic stream. */
async function typeOut(
  text: string,
  emit: (partial: string) => void,
  wordsPerTick = 3,
  tickMs = 28
) {
  const words = text.split(/(\s+)/);
  let acc = "";
  for (let i = 0; i < words.length; i += wordsPerTick * 2) {
    acc += words.slice(i, i + wordsPerTick * 2).join("");
    emit(acc);
    await sleep(tickMs);
  }
}

export function mockMeta(): SourceMeta {
  return {
    sourceId: "mock:sample",
    videoId: "sample",
    videoTitle: SAMPLE_TITLE,
    videoAuthor: SAMPLE_AUTHOR,
    origin: "captions",
    hasTiming: true,
    usedShowNotesOnly: false,
    wordCount: countWords(SAMPLE_TRANSCRIPT),
    timeline: SAMPLE_TIMELINE,
    transcript: SAMPLE_TRANSCRIPT,
  };
}

/** Deterministic stand-in for the real pipeline. Enabled with SCRIPTMATRIX_MOCK=1. */
export async function runMock(
  sections: readonly FormatId[],
  emit: (event: StreamEvent) => void
): Promise<Record<string, number>> {
  const send = <S extends FormatId>(section: S, data: SectionPayloads[S], final: boolean) =>
    emit({ type: "section", section, data, final });

  const tasks: Record<FormatId, () => Promise<void>> = {
    hooks: async () => {
      await sleep(350);
      let thesis = "";
      await typeOut(SAMPLE_THESIS, (t) => {
        thesis = t;
        send("hooks", { thesis, hooks: [] }, false);
      }, 4, 20);
      for (let i = 1; i <= SAMPLE_HOOKS.length; i++) {
        send("hooks", { thesis: SAMPLE_THESIS, hooks: SAMPLE_HOOKS.slice(0, i) }, false);
        await sleep(120);
      }
      send("hooks", { thesis: SAMPLE_THESIS, hooks: SAMPLE_HOOKS }, true);
    },
    thread: async () => {
      await sleep(600);
      for (let i = 0; i < SAMPLE_THREAD.length; i++) {
        await typeOut(SAMPLE_THREAD[i].text, (t) => {
          send("thread", [...SAMPLE_THREAD.slice(0, i), { text: t }], false);
        }, 4, 22);
      }
      send("thread", SAMPLE_THREAD, true);
    },
    linkedin: async () => {
      await sleep(800);
      await typeOut(SAMPLE_LINKEDIN, (t) => send("linkedin", t, false), 5, 24);
      send("linkedin", SAMPLE_LINKEDIN, true);
    },
    clips: async () => {
      await sleep(1000);
      const clips = sampleClips();
      for (let i = 1; i <= clips.length; i++) {
        send("clips", clips.slice(0, i), false);
        await sleep(240);
      }
      send("clips", clips, true);
    },
    article: async () => {
      await sleep(700);
      await typeOut(SAMPLE_ARTICLE, (t) => send("article", t, false), 6, 22);
      send("article", SAMPLE_ARTICLE, true);
    },
    youtube: async () => {
      await sleep(600);
      await typeOut(SAMPLE_YOUTUBE, (t) => send("youtube", t, false), 6, 22);
      send("youtube", SAMPLE_YOUTUBE, true);
    },
    captions: async () => {
      await sleep(500);
      await typeOut(SAMPLE_CAPTIONS, (t) => send("captions", t, false), 6, 22);
      send("captions", SAMPLE_CAPTIONS, true);
    },
    newsletter: async () => {
      await sleep(1100);
      await typeOut(SAMPLE_NEWSLETTER, (t) => send("newsletter", t, false), 5, 24);
      send("newsletter", SAMPLE_NEWSLETTER, true);
    },
  };

  const timings: Record<string, number> = {};
  await Promise.all(
    sections.map(async (section) => {
      const started = Date.now();
      await tasks[section]();
      timings[section] = Date.now() - started;
    })
  );
  return timings;
}
