import { expect, test, type Page } from "@playwright/test";

/** The header logos that are actually drawn: shown, with a size. */
function visibleLogos(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLImageElement>(".s-nav .s-brand img")]
      .filter((img) => {
        const r = img.getBoundingClientRect();
        return getComputedStyle(img).display !== "none" && r.width > 0 && r.height > 0;
      })
      .map((img) => img.getAttribute("src"))
  );
}

for (const width of [1280, 1440, 1600]) {
  test.describe(`header logo at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test("exactly one logo shows at every scroll position", async ({ page }) => {
      await page.goto("/", { waitUntil: "networkidle" });
      const stops = await page.evaluate(() => {
        const top = (s: string) => (document.querySelector(s)?.getBoundingClientRect().top ?? 0) + scrollY;
        return [0, 400, top("#proof") + 40, top("#how") + 40, top("#pricing") + 40, top("[aria-labelledby='close-h']") + 40, document.documentElement.scrollHeight];
      });
      for (const y of stops) {
        await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y);
        await expect.poll(() => visibleLogos(page), `scrolled to ${Math.round(y)}`).toHaveLength(1);
      }
    });

    test("the light logo shows on light ground and the reversed one on dark ground", async ({ page }) => {
      await page.goto("/", { waitUntil: "networkidle" });
      await page.evaluate(() => scrollTo({ top: document.querySelector("#how")!.getBoundingClientRect().top + scrollY + 40, behavior: "instant" }));
      await expect.poll(() => visibleLogos(page)).toEqual(["/brand/krazelo-logo-on-dark.svg"]);
      await page.evaluate(() => scrollTo({ top: document.querySelector("#pricing")!.getBoundingClientRect().top + scrollY + 40, behavior: "instant" }));
      await expect.poll(() => visibleLogos(page)).toEqual(["/brand/krazelo-logo.svg"]);
    });

    test("one logo even with every stylesheet missing (a stale or late stylesheet)", async ({ page }) => {
      await page.goto("/", { waitUntil: "networkidle" });
      await page.evaluate(() => [...document.styleSheets].forEach((s) => (s.disabled = true)));
      expect(await visibleLogos(page)).toHaveLength(1);
    });
  });
}

test("the server's first paint has exactly one logo", async ({ request }) => {
  const html = await (await request.get("/")).text();
  const brand = html.match(/<a[^>]*class="s-brand"[^>]*>([\s\S]*?)<\/a>/)?.[1] ?? "";
  const imgs = brand.match(/<img[^>]*>/g) ?? [];
  expect(imgs).toHaveLength(2);
  expect(imgs.filter((tag) => !/\shidden(=|\s|>|\/)/.test(tag))).toHaveLength(1);
});

test.describe("studio logo", () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  const shown = (page: Page) =>
    page.evaluate(() =>
      [...document.querySelectorAll<HTMLImageElement>("header a[href='/'] img")]
        .filter((img) => getComputedStyle(img).display !== "none")
        .map((img) => img.getAttribute("src"))
    );

  test("sits straight on the bar: the ink logo in light, the reversed one in dark", async ({ page }) => {
    await page.goto("/studio", { waitUntil: "networkidle" });
    await expect.poll(() => shown(page)).toEqual(["/brand/krazelo-logo.svg"]);
    // No coloured block behind it: the link is as transparent as the bar.
    const bg = await page.locator("header a[href='/']").evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(bg).toBe("rgba(0, 0, 0, 0)");
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    await expect.poll(() => shown(page)).toEqual(["/brand/krazelo-logo-on-dark.svg"]);
  });
});
