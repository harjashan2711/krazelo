import { expect, test } from "@playwright/test";

test("an unknown address gets a 404 with its own title", async ({ page }) => {
  const res = await page.goto("/no-such-page");
  expect(res?.status()).toBe(404);
  await expect(page).toHaveTitle("Page not found · Krazelo");
});

test("each public page names its own canonical address", async ({ page }) => {
  for (const path of ["/", "/privacy", "/terms"]) {
    await page.goto(path);
    const href = await page.locator('link[rel="canonical"]').getAttribute("href");
    expect(new URL(href!).pathname, path).toBe(path);
  }
});
