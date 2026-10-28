// Compare the review issues of two saved runs, before and after a prompt change:
//   npm run evals:compare -- evals/baseline.json evals/reports/latest.json
// Reads the `issues` block that `npm run evals` writes. Lower is better for every issue.
import { readFileSync } from "node:fs";

const [beforePath, afterPath] = process.argv.slice(2);
if (!beforePath || !afterPath) {
  console.error("Usage: npm run evals:compare -- <before.json> <after.json>");
  process.exit(1);
}

const load = (path) => {
  const issues = JSON.parse(readFileSync(path, "utf8")).issues;
  if (!issues) {
    console.error(`${path} has no "issues" block. Run \`npm run evals\` with the current code to produce one.`);
    process.exit(1);
  }
  return issues;
};

const before = load(beforePath);
const after = load(afterPath);
const pad = (v, n) => String(v).padEnd(n);

console.log(pad("issue", 28) + pad("before", 10) + pad("after", 10) + "change");
let worse = 0;
for (const key of Object.keys(after)) {
  const a = before[key];
  const b = after[key];
  if (a === undefined) continue;
  // Line length is information, not a score.
  const mark = a === b ? "" : key === "linkedinAvgLineChars" ? "~" : b < a ? "better" : "WORSE";
  if (mark === "WORSE") worse++;
  console.log(pad(key, 28) + pad(a, 10) + pad(b, 10) + mark);
}
process.exit(worse > 0 ? 2 : 0);
