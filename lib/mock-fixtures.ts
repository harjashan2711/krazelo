import { formatTimecode } from "./format";
import { buildTimeline } from "./transcript";
import type {
  Campaign,
  ClipMoment,
  Hook,
  ThreadPost,
  TranscriptSegment,
} from "./types";
import { verifyQuote } from "./verification";

// A fictional talk used for the landing-page demo and for SCRIPTMATRIX_MOCK=1 development runs.
// The clip quotes below are copied word for word from this transcript so verification passes
// for real instead of being hard-coded.

export const SAMPLE_TITLE = "Why our onboarding went from 14 days to 3";
export const SAMPLE_AUTHOR = "Founders Weekly";

export const SAMPLE_TRANSCRIPT: TranscriptSegment[] = [
  { sec: 0, text: "Thanks for having me. I'll start with the number that got us here: fourteen days." },
  { sec: 22, text: "That was the median time from signup to a customer's first report on their own data. Fourteen days." },
  { sec: 48, text: "And we thought that was fine, because enterprise software is slow, right? Everybody says that." },
  { sec: 75, text: "Then Dana in support pulled the tickets and found that sixty percent of them were about the same three setup steps." },
  { sec: 118, text: "So we stopped writing more docs. We deleted the setup wizard and replaced it with a single sample dataset, already loaded." },
  { sec: 164, text: "People could see a finished sample report in under four minutes without connecting anything." },
  { sec: 205, text: "The connection step moved to day two, after they already cared." },
  { sec: 250, text: "Activation went from nineteen percent to forty-four percent in six weeks." },
  { sec: 301, text: "The thing I got wrong was assuming people wanted to configure first. They want to see the result first." },
  { sec: 356, text: "We also stopped sending the seven-email welcome sequence. We send one email, from a human, with a question." },
  { sec: 410, text: "Reply rate on that one email was thirty-one percent. The seven emails never cracked five percent." },
  { sec: 470, text: "Support tickets about setup dropped by two thirds, which paid for the whole project in a month." },
  { sec: 540, text: "If you take one thing from this: measure time to first value, not time to signup." },
  { sec: 610, text: "We track it weekly now, and it's the first number on our Monday dashboard." },
  { sec: 690, text: "Fourteen days became three. Not because we built more, but because we removed the part nobody asked for." },
];

/**
 * The strip needs fine-grained speech density, but the caption-sized segments above are sparse.
 * Splitting each segment into sentences spaced across the time it was spoken gives the sample
 * the texture a real transcript has. Used for the timeline only; the text stays as written.
 */
export const SAMPLE_TIMELINE = (() => {
  const dense: TranscriptSegment[] = [];
  SAMPLE_TRANSCRIPT.forEach((seg, i) => {
    const sentences = seg.text.split(/(?<=[.?!:])\s+/);
    const span = Math.min((SAMPLE_TRANSCRIPT[i + 1]?.sec ?? seg.sec + 20) - seg.sec, 25);
    sentences.forEach((text, j) => {
      dense.push({ text, sec: Math.round(seg.sec + (span * j) / sentences.length) });
    });
  });
  return buildTimeline(dense);
})();

export const SAMPLE_THESIS =
  "Dana's support tickets showed 60% of setup questions hit the same three steps, so the team deleted the wizard, pre-loaded a sample dataset, and cut the time to a first report on a customer's own data from 14 days to 3.";

export const SAMPLE_HOOKS: Hook[] = [
  { angle: "Data", hook: "Activation went from 19% to 44% in six weeks. We deleted a feature to get there." },
  { angle: "Mistake", hook: "We assumed people wanted to configure first. They wanted to see a result." },
  { angle: "Contrarian", hook: "Enterprise software is not slow. Our onboarding was." },
  { angle: "Story", hook: "Dana in support pulled the tickets. Sixty percent were about the same three setup steps." },
  { angle: "Direct", hook: "Measure time to first value, not time to signup." },
];

export const SAMPLE_THREAD: ThreadPost[] = [
  { text: "Our median customer took 14 days to see their first report on their own data. We called that normal for enterprise software. It was a choice we'd never looked at.", sourceSec: 22 },
  { text: "Then Dana in support pulled the tickets. Sixty percent were about the same three setup steps.", sourceSec: 75 },
  { text: "We did not write better docs. We deleted the setup wizard and loaded a sample dataset into every new account.", sourceSec: 118 },
  { text: "A new user now sees a finished sample report in under four minutes without connecting anything. Connecting their own data moved to day two, after they already cared.", sourceSec: 164 },
  { text: "Activation went from 19% to 44% in six weeks.", sourceSec: 250 },
  { text: "We also dropped the seven-email welcome sequence for one email, from a human, asking a question. It got a 31% reply rate. The seven emails never cracked 5%.", sourceSec: 356 },
  { text: "The takeaway is small. Track time to first value, not time to signup. It's the first number on our Monday dashboard now.", sourceSec: 540 },
];

export const SAMPLE_LINKEDIN = `Our median customer took 14 days to see their first report on their own data.
We called that normal. Enterprise software is slow, everybody says so.

Then Dana in support pulled the tickets. Sixty percent were about the same three setup steps.

So we didn't write more docs. We deleted the setup wizard and loaded a sample dataset into every new account. A new user now sees a finished sample report in under four minutes, without connecting anything. Connecting their own data moved to day two, after they already cared.

Six weeks later, activation went from 19% to 44%.

Two more changes mattered:
We replaced a seven-email welcome sequence with one email, from a person, asking a question. It got a 31% reply rate. The old sequence never cracked 5%.
Setup tickets dropped by two thirds, which paid for the whole project in a month.

What I got wrong: I assumed people wanted to configure first. They want to see the result first.

Which number does your team look at first on Monday?`;

export const SAMPLE_NEWSLETTER = `Subject: The setup wizard we deleted

Fourteen days. That was the median time from signup to a first report on a customer's own data, until Dana in support noticed that 60% of tickets covered the same three setup steps. The fix was subtraction: no wizard, a sample dataset already loaded, and the connection step moved to day two.

- Activation rose from 19% to 44% in six weeks.
- One human email got a 31% reply rate; the seven-email sequence never passed 5%.
- Setup tickets fell by two thirds, paying for the project in a month.`;

const CLIP_QUOTES: Array<{ sec: number; headline: string; quote: string }> = [
  { sec: 301, headline: "What we got wrong", quote: "They want to see the result first." },
  { sec: 410, headline: "One human email beat seven", quote: "The seven emails never cracked five percent." },
  { sec: 540, headline: "The only number to track", quote: "Measure time to first value, not time to signup." },
  { sec: 690, headline: "Fourteen days became three", quote: "Fourteen days became three. Not because we built more, but because we removed the part nobody asked for." },
];

/** Three lines for the landing-page quote check; tests/fixtures.test.ts pins their verdicts. */
export const DEMO_QUOTES: Array<{ quote: string; note: string }> = [
  { quote: "They want to see the result first.", note: "These exact words are in the transcript." },
  {
    quote: "They wanted to see the result before configuring first.",
    note: "Close to what was said, but reworded.",
  },
  { quote: "Revenue doubled every quarter after the redesign.", note: "Nothing like this was said." },
];

export function sampleClips(): ClipMoment[] {
  const corpus = SAMPLE_TRANSCRIPT.map((s) => s.text).join(" ");
  return CLIP_QUOTES.map((c) => ({
    startSec: c.sec,
    timestamp: formatTimecode(c.sec),
    headline: c.headline,
    quote: c.quote,
    verification: verifyQuote(c.quote, corpus),
  }));
}

export function sampleCampaign(): Campaign {
  return {
    id: "sample",
    createdAt: new Date().toISOString(),
    youtubeUrl: "",
    videoId: "sample",
    videoTitle: SAMPLE_TITLE,
    videoAuthor: SAMPLE_AUTHOR,
    origin: "captions",
    hasTiming: true,
    timeline: SAMPLE_TIMELINE,
    transcript: SAMPLE_TRANSCRIPT,
    tone: "Founder Field Notes (First-Person)",
    thesis: SAMPLE_THESIS,
    hooks: SAMPLE_HOOKS,
    thread: SAMPLE_THREAD,
    linkedin: SAMPLE_LINKEDIN,
    clips: sampleClips(),
    newsletter: SAMPLE_NEWSLETTER,
  };
}

// --- On-request formats -------------------------------------------------------------------------

export const SAMPLE_ARTICLE = `# We deleted the setup wizard and activation more than doubled

Our median customer took 14 days to see their first report on their own data. We called that normal for enterprise software. It was a choice we had never looked at.

## Sixty percent of tickets were the same three questions

Dana in support pulled the tickets. Sixty percent were about the same three setup steps.

## We showed the result first

> They want to see the result first.

So we deleted the setup wizard and loaded a sample dataset into every new account. A new user now sees a finished sample report in under four minutes without connecting anything. Connecting their own data moved to day two, after they already cared.

## What changed

Activation went from 19% to 44% in six weeks. We also dropped the seven-email welcome sequence for one email, from a human, asking a question. It got a 31% reply rate. The seven emails never cracked 5%.

Track time to first value, not time to signup. It is the first number on our Monday dashboard now.`;

export const SAMPLE_YOUTUBE = `We cut onboarding from 14 days to 3 by deleting the setup wizard. Here is what support tickets showed us and what we did about it.

You will see the numbers behind the change, why one human email beat seven automated ones, and the single metric we now check every Monday.

Chapters
0:00 The 14-day problem
1:15 What the support tickets showed
2:44 Sample data instead of a wizard
4:10 Activation from 19% to 44%
6:50 One human email beat seven
9:00 The one number to track`;

export const SAMPLE_CAPTIONS = `## Threads
We cut onboarding from 14 days to 3 by deleting the setup wizard and loading sample data into every new account. Activation went from 19% to 44% in six weeks. What we got wrong: we assumed customers wanted to configure first. They wanted to see the result.

## Bluesky
We deleted our setup wizard and loaded sample data into every new account. Activation went from 19% to 44% in six weeks.

## Instagram
14 days to a first report on their own data. We called that normal.

Then we pulled the support tickets: 60% were the same three setup questions.

So we deleted the wizard and showed a finished sample report in under four minutes. Activation: 19% to 44%.

#onboarding #saas #productgrowth #customersuccess`;
