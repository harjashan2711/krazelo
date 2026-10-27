// Captures the studio in its main states. Usage: node scripts/studio-shots.mjs [outDir]
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const out = process.argv[2] ?? ".impeccable/review";
const base = process.env.BASE ?? "http://localhost:3000";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const problems = [];
try {
  for (const [width, height, theme] of [
    [1440, 900, "light"],
    [1440, 900, "dark"],
    [390, 844, "light"],
  ]) {
    const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme, reducedMotion: "reduce" });
    await context.addInitScript((t) => localStorage.setItem("scriptmatrix_theme", t), theme);
    const page = await context.newPage();
    page.on("pageerror", (e) => problems.push(`${width}/${theme} pageerror: ${e.message}`));
    page.on("console", (m) => m.type() === "error" && problems.push(`${width}/${theme} console: ${m.text()}`));

    const tag = `${width}${theme === "dark" ? "-dark" : ""}`;
    await page.goto(`${base}/studio`, { waitUntil: "networkidle" });
    await page.screenshot({ path: `${out}/studio-empty-${tag}.png` });

    await page.getByRole("button", { name: "Load the sample output" }).click();
    await page.waitForSelector("text=Post 1");
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}/studio-sample-${tag}.png`, fullPage: width < 1000 });

    if (width >= 1000 && theme === "light") {
      await page.getByRole("tab", { name: "Clips" }).click();
      await page.waitForTimeout(200);
      await page.screenshot({ path: `${out}/studio-clips-${tag}.png` });
      await page.getByRole("tab", { name: "LinkedIn" }).click();
      await page.waitForTimeout(200);
      await page.screenshot({ path: `${out}/studio-linkedin-${tag}.png` });
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    console.log(`${tag}: overflowX=${overflow}px`);
    await context.close();
  }
} finally {
  await browser.close();
}
console.log(problems.length ? `PROBLEMS:\n${problems.join("\n")}` : "no console errors");
