// Download the captions for the golden set into evals/golden/<id>.txt as "[M:SS] text" lines.
// Usage: node scripts/evals-fetch.mjs        (re-run any time; existing files are kept; delete a file to refetch)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { YoutubeTranscript } from "youtube-transcript";

const set = JSON.parse(readFileSync("evals/golden-set.json", "utf8"));
mkdirSync("evals/golden", { recursive: true });

const clock = (sec) => {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = String(sec % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
};

// Caption libraries disagree on seconds or milliseconds; the same test as lib/transcript.ts.
const toSeconds = (items) => {
  const max = items.reduce((m, i) => Math.max(m, i.offset || 0), 0);
  const ms = max > 18_000;
  return items.map((i) => ({ sec: Math.round(ms ? (i.offset || 0) / 1000 : i.offset || 0), text: String(i.text).replace(/\s+/g, " ").trim() }));
};

let failed = 0;
for (const talk of set.talks) {
  const file = `evals/golden/${talk.id}.txt`;
  if (existsSync(file)) {
    console.log(`kept    ${talk.id}`);
    continue;
  }
  try {
    const items = toSeconds(await YoutubeTranscript.fetchTranscript(talk.videoId, { lang: "en" }));
    if (items.length < 20) throw new Error(`only ${items.length} caption lines`);
    // The library falls back to whatever track exists. A non-English track would make every quote
    // check fail for a reason that has nothing to do with the product, so refuse it.
    const sample = items.slice(0, 40).map((i) => i.text).join(" ");
    const latin = (sample.match(/[A-Za-z]/g) ?? []).length / Math.max(1, sample.replace(/\s/g, "").length);
    if (latin < 0.7) throw new Error("captions are not in English");
    // Join caption fragments into lines of about 15 seconds, each starting with its time.
    const lines = [];
    let start = items[0].sec;
    let buf = [];
    for (const it of items) {
      if (it.sec - start >= 15 && buf.length) {
        lines.push(`[${clock(start)}] ${buf.join(" ")}`);
        start = it.sec;
        buf = [];
      }
      if (it.text) buf.push(it.text);
    }
    if (buf.length) lines.push(`[${clock(start)}] ${buf.join(" ")}`);
    writeFileSync(file, lines.join("\n") + "\n");
    const minutes = Math.round(items[items.length - 1].sec / 60);
    console.log(`fetched ${talk.id}: ${lines.length} lines, about ${minutes} min`);
  } catch (err) {
    failed++;
    console.log(`FAILED  ${talk.id} (${talk.videoId}): ${err instanceof Error ? err.message : err}`);
  }
}
process.exitCode = failed ? 1 : 0;
