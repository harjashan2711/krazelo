// Full path through the UI against the running dev server: landing form -> studio -> streamed posts.
// Usage: node scripts/e2e-live.mjs [youtube-url]   (set BASE to change the server)
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const url = process.argv[2] ?? "https://www.youtube.com/watch?v=eIho2S0ZahI";
const base = process.env.BASE ?? "http://localhost:3000";
const out = ".impeccable/review";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
const page = await context.newPage();
const problems = [];
page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
page.on("console", (m) => m.type() === "error" && problems.push(`console: ${m.text()}`));

const t0 = Date.now();
const since = () => `${((Date.now() - t0) / 1000).toFixed(1)}s`;

await page.goto(base, { waitUntil: "networkidle" });
await page.getByLabel("YouTube link").fill(url);
await page.getByRole("button", { name: "Write my posts" }).click();
await page.waitForURL("**/studio**");
console.log(`${since()} on studio, generation auto-started`);

await page.waitForSelector("text=Post 1", { timeout: 60_000 });
console.log(`${since()} first post visible`);
await page.screenshot({ path: `${out}/live-streaming.png` });

await page.waitForSelector("text=/Finished in \\d+ seconds/", { timeout: 180_000 });
console.log(`${since()} finished`);
await page.screenshot({ path: `${out}/live-done.png` });

const posts = await page.locator("textarea[aria-label^='Post ']").count();
console.log(`thread posts: ${posts}`);
for (const tab of ["LinkedIn", "Clips", "Hooks", "Newsletter"]) {
  await page.getByRole("tab", { name: tab }).click();
  await page.waitForTimeout(150);
  const badges =
    tab === "Clips"
      ? await page.locator("#channel-panel li span:text-matches('^(Verified|Paraphrased|Not found)$')").allInnerTexts()
      : [];
  console.log(`${tab}: ok${badges.length ? ` verdicts=${badges.join(",")}` : ""}`);
}
await page.screenshot({ path: `${out}/live-newsletter.png` });

await browser.close();
console.log(problems.length ? `PROBLEMS:\n${problems.join("\n")}` : "no console errors");
