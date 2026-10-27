// Usage: node scripts/screenshot.mjs <url-path> <out-prefix> [--theme=dark] [--widths=1440,390] [--full]
// Captures the running dev server (default http://localhost:3000) at the given widths.
// Entrance animations are settled first so a capture never shows a half-faded element.
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { chromium } from "@playwright/test";

const [, , path = "/", prefix = ".impeccable/review/shot", ...flags] = process.argv;
const opt = (name, fallback) => flags.find((f) => f.startsWith(`--${name}=`))?.split("=")[1] ?? fallback;
const theme = opt("theme", "light");
const widths = opt("widths", "1440,390").split(",").map(Number);
const full = flags.includes("--full");
const base = opt("base", "http://localhost:3000");
const heightFor = (w) => (w >= 1000 ? 900 : 844);

mkdirSync(dirname(prefix), { recursive: true });
const browser = await chromium.launch();
try {
  for (const width of widths) {
    const context = await browser.newContext({
      viewport: { width, height: heightFor(width) },
      colorScheme: theme,
      reducedMotion: "reduce",
    });
    await context.addInitScript((t) => localStorage.setItem("scriptmatrix_theme", t), theme);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    page.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text()}`));
    await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(400);
    const file = `${prefix}-${width}${theme === "dark" ? "-dark" : ""}.png`;
    await page.screenshot({ path: file, fullPage: full });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    console.log(`${file}  overflowX=${overflow}px${errors.length ? "  ERRORS: " + errors.join(" | ") : ""}`);
    await context.close();
  }
} finally {
  await browser.close();
}
