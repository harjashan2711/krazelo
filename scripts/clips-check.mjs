// Prints what the Clips tab shows for the transcript the server already cached.
import { chromium } from "@playwright/test";

const base = process.env.BASE ?? "http://localhost:3000";
const url = process.argv[2] ?? "https://www.youtube.com/watch?v=eIho2S0ZahI";
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
await page.goto(`${base}/studio?url=${encodeURIComponent(url)}&go=1`, { waitUntil: "networkidle" });
await page.waitForSelector("text=/Finished in \\d+ seconds/", { timeout: 180_000 });
await page.getByRole("tab", { name: "Clips" }).click();
await page.waitForTimeout(300);
const items = await page.locator("#channel-panel ul > li").evaluateAll((els) =>
  els.map((el) => el.innerText.replace(/\s+/g, " ").slice(0, 200))
);
console.log(`${items.length} clip items:`);
items.forEach((t, i) => console.log(`${i + 1}. ${t}`));
await page.screenshot({ path: ".impeccable/review/live-clips.png" });
await browser.close();
