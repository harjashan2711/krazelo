import { expect, test, type Page } from "@playwright/test";

// The landing page's motion: final states under reduced motion (the config's default), the proof
// slider by keyboard, and the moving versions with motion allowed.

const POST_1 = "Our median customer took 14 days";
const POST_7 = "The takeaway is small";

const slider = (page: Page) => page.getByRole("slider", { name: "Playhead position in the sample talk" });
const proofPost = (page: Page) => page.locator(".s-proof-card[data-tone='lime'] [data-active='true']");

test.describe("reduced motion shows final states", () => {
  test("hero picture: all three posts show and the playhead is hidden", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    const cards = page.locator(".s-viz-card");
    await expect(cards).toHaveCount(3);
    for (const card of await cards.all()) await expect(card).toHaveCSS("opacity", "1");
    await expect(page.locator(".s-viz-sweep")).toBeHidden();
  });

  test("studio mock-up: the whole thread is written, chips showing, no caret, no replay", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    const demo = page.locator(".s-demo");
    await demo.scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    await expect(demo.locator(".s-tpost[data-state='done']")).toHaveCount(3);
    await expect(demo.locator(".s-chip-in[data-on='true']")).toHaveCount(3);
    await expect(demo.locator(".s-caret")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Replay the thread demo" })).toBeHidden();
  });

  test("FAQ answers open instantly, by click and by keyboard", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    const item = page.locator("details.s-faq-item", { hasText: "Which videos work?" });
    const answer = item.getByText("Public YouTube videos.");
    await expect(answer).toBeHidden();
    await item.locator("summary").click();
    await expect(item).toHaveAttribute("open", "");
    await expect(answer).toBeVisible();
    expect((await item.locator(".s-faq-a").boundingBox())!.height).toBeGreaterThan(40);
    await item.locator("summary").press("Enter");
    await expect(item).not.toHaveAttribute("open", "");
    await expect(answer).toBeHidden();
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("FAQ answers still open", async ({ page }) => {
    await page.goto("/");
    const item = page.locator("details.s-faq-item", { hasText: "Will it sound like me?" });
    await item.locator("summary").click();
    await expect(item.getByText("It starts from a tone you pick")).toBeVisible();
  });
});

test.describe("proof slider by keyboard", () => {
  test("arrows, Home and End move the playhead and swap the post", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    const range = slider(page);
    await range.focus();
    await page.keyboard.press("Home");
    await expect(range).toHaveValue("0");
    await expect(range).toHaveAttribute("aria-valuetext", "0:00, post 1 of 7");
    await expect(proofPost(page)).toContainText(POST_1);

    await page.keyboard.press("ArrowRight");
    await expect(range).toHaveValue("5");

    await page.keyboard.press("End");
    await expect(range).toHaveValue("710");
    await expect(range).toHaveAttribute("aria-valuetext", /^11:50, post 7 of 7$/);
    await expect(proofPost(page)).toContainText(POST_7);
    // Once driven by hand, the cards announce their changes.
    await expect(page.locator(".s-proof-card").first()).toHaveAttribute("aria-live", "polite");
  });

  test("the focused slider shows a focus ring", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await page.locator("#proof").scrollIntoViewIfNeeded();
    await page.keyboard.press("Tab"); // put the page in keyboard mode
    await slider(page).focus();
    const outline = await slider(page).evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(outline).toBe("solid");
  });
});

test.describe("with motion", () => {
  test.use({ reducedMotion: "no-preference" });

  // A fresh tab, no scrolling, no resize: the loop must already be running.
  for (const [width, height] of [
    [375, 812],
    [1280, 800],
  ]) {
    test(`hero playhead moves within 2 seconds of load at ${width}px`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "no-preference" });
      const page = await context.newPage();
      await page.goto("/", { waitUntil: "commit" });
      const sweep = page.locator(".s-viz-sweep");
      const x = () => sweep.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41);
      await expect(sweep).toBeVisible();
      const first = await x();
      await expect.poll(x, { timeout: 2000, intervals: [100] }).not.toBe(first);
      await context.close();
    });
  }

  test("the thread types itself in on scroll, and Replay starts it again", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    const demo = page.locator(".s-demo");
    await demo.scrollIntoViewIfNeeded();
    await expect(demo.locator(".s-caret")).toHaveCount(1);
    await expect(demo.locator(".s-tpost").first()).toHaveAttribute("data-state", "done", { timeout: 8000 });
    await expect(demo.locator(".s-chip-in[data-on='true']").first()).toBeVisible();
    await expect(demo.locator(".s-tpost[data-state='done']")).toHaveCount(3, { timeout: 15000 });

    await page.getByRole("button", { name: "Replay the thread demo" }).click();
    await expect(demo.locator(".s-tpost").nth(2)).toHaveAttribute("data-state", "wait");
    await expect(demo.locator(".s-caret")).toHaveCount(1);
  });

  test("scrolling moves the proof playhead until someone drags it", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    const range = slider(page);
    const top = await page.locator("#proof").evaluate((el) => el.getBoundingClientRect().top + scrollY);
    await page.evaluate((y) => scrollTo({ top: y - 500, behavior: "instant" }), top);
    await page.waitForTimeout(900);
    const before = Number(await range.inputValue());
    await page.evaluate((y) => scrollTo({ top: y + 200, behavior: "instant" }), top);
    await expect.poll(async () => Number(await range.inputValue())).toBeGreaterThan(before);

    await range.focus();
    await page.keyboard.press("Home");
    await page.evaluate((y) => scrollTo({ top: y + 400, behavior: "instant" }), top);
    await page.waitForTimeout(900);
    await expect(range).toHaveValue("0");
  });

  test("layout stays put while everything moves (CLS under 0.1)", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await page.evaluate(() => {
      (window as unknown as { cls: number }).cls = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as Array<PerformanceEntry & { value: number; hadRecentInput: boolean }>)
          if (!e.hadRecentInput) (window as unknown as { cls: number }).cls += e.value;
      }).observe({ type: "layout-shift", buffered: true });
    });
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < height; y += 400) {
      await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y);
      await page.waitForTimeout(250);
    }
    const cls = await page.evaluate(() => (window as unknown as { cls: number }).cls);
    expect(cls).toBeLessThan(0.1);
  });
});
