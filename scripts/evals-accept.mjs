// Accept the latest eval run as the baseline: copies its metrics (no generated text) to evals/baseline.json.
import { readFileSync, writeFileSync } from "node:fs";

const latest = JSON.parse(readFileSync("evals/reports/latest.json", "utf8"));
const baseline = {
  acceptedAt: new Date().toISOString(),
  from: latest.at,
  aggregate: latest.aggregate,
  issues: latest.issues,
  talks: latest.talks.map((t) => ({ id: t.talk.id, score: t.score })),
};
writeFileSync("evals/baseline.json", JSON.stringify(baseline, null, 2) + "\n");
console.log(`Baseline updated from the run at ${latest.at}.`);
