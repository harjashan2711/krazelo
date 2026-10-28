// Runs the golden set through the live /api/generate endpoint and scores what comes back.
//
//   npm run evals:fetch      once, to download the talks
//   npm run dev              (or: npm run build && npm start), with a Gemini key in .env.local
//   npm run evals            BASE=http://localhost:3100 to point at another server
//
// Every run writes evals/reports/latest.json (git-ignored, it holds generated text) and compares
// itself with evals/baseline.json, the metrics of the last accepted run (committed, no text).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";
import {
  aggregate,
  checkTargets,
  compareRuns,
  scoreTalk,
  type Aggregate,
  type EvalOutput,
  type TalkScore,
} from "./score";
import { aggregateIssues, compareIssues, scoreIssues, type IssueScore } from "./issues";
import { DAILY_LIMIT_MESSAGE } from "@/lib/server/errors";
import type { SectionId, SectionPayloads, StreamEvent } from "@/lib/types";

const BASE = process.env.BASE ?? "http://localhost:3000";
const ONLY = process.env.TALK?.split(",").map((s) => s.trim()).filter(Boolean);

interface Talk {
  id: string;
  videoId: string;
  style: string;
}
const talks: Talk[] = (JSON.parse(readFileSync("evals/golden-set.json", "utf8")) as { talks: Talk[] }).talks.filter(
  (t) => !ONLY || ONLY.includes(t.id)
);

interface TalkResult {
  talk: Talk;
  score: TalkScore;
  issues: IssueScore;
  error?: string;
  output: EvalOutput;
}
const results: TalkResult[] = [];

const emptyOutput = (): EvalOutput => ({ thesis: "", hooks: [], thread: [], linkedin: "", clips: [], newsletter: "" });

/** Run one transcript through the generator the way the studio does, and collect every section. */
async function generate(transcript: string) {
  const out = emptyOutput();
  const started = Date.now();
  let firstSectionMs: number | null = null;
  let error: string | undefined;

  const res = await fetch(`${BASE}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pastedTranscript: transcript }),
  });
  if (!res.ok || !res.body) {
    const detail = (await res.json().catch(() => ({}))) as { error?: string };
    return { out, timings: { firstSectionMs, totalMs: Date.now() - started }, error: detail.error ?? `HTTP ${res.status}` };
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  const apply = (event: StreamEvent) => {
    if (event.type === "error") error = event.error;
    if (event.type === "section-error") error = `${event.section}: ${event.error}`;
    if (event.type !== "section") return;
    if (firstSectionMs === null && event.final) firstSectionMs = Date.now() - started;
    const section = event.section as SectionId;
    if (section === "hooks") {
      const d = event.data as SectionPayloads["hooks"];
      out.thesis = d.thesis;
      out.hooks = d.hooks;
    } else if (section === "thread") out.thread = event.data as SectionPayloads["thread"];
    else if (section === "linkedin") out.linkedin = event.data as string;
    else if (section === "clips") out.clips = event.data as SectionPayloads["clips"];
    else if (section === "newsletter") out.newsletter = event.data as string;
  };

  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    pending += decoder.decode(value, { stream: true });
    const lines = pending.split("\n");
    pending = lines.pop() ?? "";
    for (const line of lines) if (line.trim()) apply(JSON.parse(line) as StreamEvent);
  }
  if (pending.trim()) apply(JSON.parse(pending) as StreamEvent);

  return { out, timings: { firstSectionMs, totalMs: Date.now() - started }, error };
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** The free Gemini tier is sometimes overloaded. That is not a quality result, so wait and try again. */
const isBusy = (error?: string) => Boolean(error && /busy|too many requests|try again/i.test(error));
const RETRIES = 3;
const RETRY_WAIT_MS = 45_000;

// Once the day's allowance is spent the app falls back to a smaller model, so anything scored after
// that point would describe the fallback, not the product. Nothing is scored from then on.
let dailyLimitHit = false;

async function generateWithRetry(transcript: string) {
  let attempt = await generate(transcript);
  for (let n = 1; n <= RETRIES && isBusy(attempt.error) && attempt.error !== DAILY_LIMIT_MESSAGE; n++) {
    console.log(`  provider busy (${attempt.error}); waiting ${RETRY_WAIT_MS / 1000}s, retry ${n}/${RETRIES}`);
    await wait(RETRY_WAIT_MS);
    attempt = await generate(transcript);
  }
  return attempt;
}

describe("golden set", () => {
  for (const talk of talks) {
    const file = `evals/golden/${talk.id}.txt`;
    it.skipIf(!existsSync(file))(
      `${talk.id}: ${talk.style}`,
      async () => {
        const transcript = readFileSync(file, "utf8");
        if (dailyLimitHit) throw new Error("Skipped: the daily AI limit was reached earlier in this run.");
        const { out, timings, error } = await generateWithRetry(transcript);
        if (error === DAILY_LIMIT_MESSAGE) {
          dailyLimitHit = true;
          throw new Error(`${DAILY_LIMIT_MESSAGE} This talk was not scored.`);
        }
        // The plain text with the [M:SS] markers removed, to re-check every Verified quote against.
        const sourceText = transcript.replace(/^\[[\d:]+\]\s*/gm, "");
        results.push({
          talk,
          score: scoreTalk(out, timings, sourceText),
          // The live runs send a pasted transcript, which is written as the poster's own video.
          issues: scoreIssues(out, sourceText, { perspective: "own", title: talk.id }),
          error,
          output: out,
        });
        expect(error, "the run should finish without an error").toBeUndefined();
      },
      600_000
    );
  }
});

const pad = (v: string | number, n: number) => String(v).padEnd(n);

afterAll(() => {
  if (results.length === 0) {
    console.log("\nNo talks were run. Did you run `npm run evals:fetch`?");
    return;
  }
  if (dailyLimitHit) {
    console.log(
      "\nThe daily AI limit was reached during this run. Talks run after that point are not scored, and the targets below cover only the talks that finished before it. Run again after the limit resets, or with a paid key, before trusting this."
    );
  }
  const scores = results.map((r) => r.score);
  const agg = aggregate(scores);

  console.log("\n" + pad("talk", 10) + pad("sections", 10) + pad("cited", 8) + pad("over", 6) + pad("quotes ok", 11) + pad("recheck", 9) + pad("machine", 9) + pad("1st text", 10) + "total");
  for (const r of results) {
    const s = r.score;
    console.log(
      pad(r.talk.id, 10) +
        pad(`${s.sectionsPresent}/5`, 10) +
        pad(`${s.threadCited}/${s.threadPosts}`, 8) +
        pad(s.threadOverLimit, 6) +
        pad(`${s.clipsVerified}/${s.clips}`, 11) +
        pad(s.verifiedButNotInSource === 0 ? "ok" : `${s.verifiedButNotInSource} bad`, 9) +
        pad(s.bannedHits, 9) +
        pad(s.firstSectionMs === null ? "n/a" : `${(s.firstSectionMs / 1000).toFixed(1)}s`, 10) +
        `${(s.totalMs / 1000).toFixed(1)}s` +
        (r.error ? `   ERROR: ${r.error}` : "") +
        (s.bannedPhrases.length ? `   [${s.bannedPhrases.join(", ")}]` : "")
    );
  }

  console.log("\nTargets");
  for (const c of checkTargets(agg)) console.log(`  ${c.ok ? "pass" : "FAIL"}  ${c.name}: ${c.actual} (want ${c.wanted})`);

  mkdirSync("evals/reports", { recursive: true });
  const issues = aggregateIssues(results.map((r) => r.issues));
  console.log("\nIssues from review (lower is better)");
  for (const [name, value] of Object.entries(issues)) console.log(`  ${pad(name, 28)}${value}`);
  const report = { at: new Date().toISOString(), base: BASE, aggregate: agg, issues, talks: results };
  writeFileSync("evals/reports/latest.json", JSON.stringify(report, null, 2));
  writeFileSync(`evals/reports/${report.at.replace(/[:.]/g, "-")}.json`, JSON.stringify(report, null, 2));

  if (existsSync("evals/baseline.json")) {
    const saved = JSON.parse(readFileSync("evals/baseline.json", "utf8")) as { aggregate: Aggregate; issues?: Record<string, number> };
    const baseline = saved.aggregate;
    const moves = [...compareRuns(baseline, agg), ...(saved.issues ? compareIssues(saved.issues, issues) : [])];
    console.log("\nAgainst the baseline" + (moves.length ? "" : ": no change"));
    for (const line of moves) console.log("  " + line);
  } else {
    console.log("\nNo baseline yet. To accept this run as the baseline: npm run evals:accept");
  }
});

describe("targets", () => {
  it("the run meets every target", () => {
    const failed = checkTargets(aggregate(results.map((r) => r.score))).filter((c) => !c.ok);
    expect(failed.map((c) => `${c.name}: ${c.actual}, want ${c.wanted}`)).toEqual([]);
  });
});
