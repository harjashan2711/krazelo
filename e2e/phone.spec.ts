import { expect, test } from "@playwright/test";
import { SAMPLE_THREAD } from "../lib/mock-fixtures";
import { clippedTextBoxes, mockGenerate, mockSection, smallTapTargets } from "./helpers";

// A phone: 375 wide, touch only, so (pointer: coarse) applies.
test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

const LONG =
  "Our median customer took 14 days to see their first report. We called that normal for enterprise software, and nobody on the team questioned it for a year. Then we watched five customers try it, live, and saw the same three steps stop every one of them cold.";

async function openSample(page: import("@playwright/test").Page) {
  await page.goto("/studio");
  await page.getByRole("button", { name: "Load the sample output" }).click();
  await expect(page.getByRole("textbox", { name: "Post 1" })).toBeVisible();
}

test.describe("on a phone", () => {
  test("every link and control on the landing page has a 44 by 44 touch area", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    expect(await smallTapTargets(page)).toEqual([]);
    await page.evaluate(() => scrollTo(0, 0));
    await page.locator("summary[aria-label='Menu']").click();
    await expect(page.locator(".s-menu-panel")).toBeVisible();
    expect(await smallTapTargets(page)).toEqual([]);
  });

  test("every control in the studio has a 44 by 44 touch area, in every tab of the results", async ({ page }) => {
    // Measured once the account state has arrived, since it changes the header.
    await page.goto("/studio", { waitUntil: "networkidle" });
    expect(await smallTapTargets(page)).toEqual([]);

    await page.getByRole("button", { name: "Load the sample output" }).click();
    await expect(page.getByRole("textbox", { name: "Post 1" })).toBeVisible();
    expect(await smallTapTargets(page)).toEqual([]);
    for (const name of ["Week plan", "LinkedIn", "Newsletter", "Hooks", "Clips"]) {
      await page.getByRole("tab", { name: new RegExp(`^${name}`) }).click();
      expect(await smallTapTargets(page), name).toEqual([]);
    }
  });

  test("timeline markers become thumb-sized buttons that jump to their post", async ({ page }) => {
    await openSample(page);
    const jump = page.getByRole("group", { name: "Jump to a moment" });
    expect(await jump.getByRole("button").count()).toBeGreaterThan(3);
    const third = jump.getByRole("button", { name: /^Thread post 3 at / });
    const box = await third.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
  });

  test("post text is shown in full on a fresh load, with no inner scrollbar", async ({ page }) => {
    await openSample(page);
    await page.getByRole("textbox", { name: "Post 1" }).fill(LONG);
    expect(await clippedTextBoxes(page)).toEqual([]);
  });

  test("post boxes grow to fit after a resize and a rotation", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openSample(page);
    await page.setViewportSize({ width: 375, height: 812 });
    await expect.poll(() => clippedTextBoxes(page)).toEqual([]);
    await page.setViewportSize({ width: 812, height: 375 });
    await expect.poll(() => clippedTextBoxes(page)).toEqual([]);
    await page.setViewportSize({ width: 375, height: 812 });
    await expect.poll(() => clippedTextBoxes(page)).toEqual([]);
  });

  test("a post grows to fit after Refine and after Regenerate", async ({ page }) => {
    await mockGenerate(page);
    await page.goto("/studio");
    await page.getByLabel("YouTube link").fill("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    await page.getByRole("button", { name: "Write my posts" }).click();
    const post = page.getByRole("textbox", { name: "Post 1" });
    await expect(post).toHaveValue(SAMPLE_THREAD[0].text);

    await page.route("**/api/refine", (route) => route.fulfill({ json: { text: LONG } }));
    await page.getByRole("button", { name: "Refine" }).first().click();
    await page.getByRole("button", { name: "Punchier" }).click();
    await expect(post).toHaveValue(LONG);
    expect(await clippedTextBoxes(page)).toEqual([]);

    const longer = `${LONG} ${LONG}`;
    await mockSection(page, "thread", [{ ...SAMPLE_THREAD[0], text: longer }, ...SAMPLE_THREAD.slice(1)]);
    await page.getByRole("button", { name: "Regenerate" }).first().click();
    await expect(post).toHaveValue(longer);
    expect(await clippedTextBoxes(page)).toEqual([]);
  });
});

test.describe("headings", () => {
  for (const path of ["/", "/studio", "/login", "/privacy", "/terms", "/share", "/no-such-page"]) {
    test(`${path} has exactly one h1`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("h1")).toHaveCount(1);
    });
  }

  test("the results view's one h1 is the video title", async ({ page }) => {
    await openSample(page);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/onboarding/i);
  });
});
