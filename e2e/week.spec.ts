import { expect, test } from "@playwright/test";
import { SAMPLE_THREAD } from "../lib/mock-fixtures";
import { mockGenerate } from "./helpers";

async function readDownload(download: { createReadStream(): Promise<NodeJS.ReadableStream | null> }) {
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream ?? []) chunks.push(Buffer.from(chunk as Buffer));
  return Buffer.concat(chunks);
}

test.describe("a place to come back to", () => {
  test("every piece of work has its own address and survives a reload", async ({ page }) => {
    await mockGenerate(page);
    await page.goto("/studio");
    await page.getByLabel("YouTube link").fill("https://youtu.be/dQw4w9WgXcQ");
    await page.getByRole("button", { name: "Write my posts" }).click();
    await expect(page.getByText(/Finished in/)).toBeVisible();

    await expect(page).toHaveURL(/\/studio\/[0-9a-f-]{36}$/);
    await page.reload();
    await expect(page.getByRole("tab", { name: "Week plan" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("heading", { name: "A test talk" })).toBeVisible();
  });

  test("an address that is not saved here says so", async ({ page }) => {
    await page.goto("/studio/not-a-real-id");
    await expect(page.getByRole("status").filter({ hasText: "isn't saved on this device" })).toBeVisible();
    await expect(page.getByLabel("YouTube link")).toBeVisible();
  });

  test("New video goes back to the plain studio address", async ({ page }) => {
    await page.goto("/studio");
    await page.getByRole("button", { name: "Load the sample output" }).click();
    await expect(page).toHaveURL(/\/studio\/sample$/);
    await page.getByRole("button", { name: "New video" }).click();
    await expect(page).toHaveURL(/\/studio$/);
  });
});

test.describe("week plan", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/studio");
    await page.getByRole("button", { name: "Load the sample output" }).click();
    await page.getByRole("tab", { name: "Week plan" }).click();
  });

  test("lays the posts over seven days, thread first", async ({ page }) => {
    const days = page.locator("#channel-panel ol > li");
    await expect(days).toHaveCount(7);
    await expect(days.first()).toContainText("Mon");
    await expect(days.first()).toContainText("X thread, 7 posts");
    await expect(days.nth(1)).toContainText("LinkedIn post");
  });

  test("a post can move to another day, and the order survives a reload", async ({ page }) => {
    const titles = page.locator("#channel-panel ol > li h3");
    await page.getByRole("button", { name: "Move LinkedIn post earlier" }).click();
    await expect(titles.first()).toHaveText("LinkedIn post");

    await page.reload();
    await expect(titles.first()).toHaveText("LinkedIn post");
  });

  test("exports a calendar with one event a day, and a CSV", async ({ page }) => {
    await page.getByLabel("Week starts").fill("2026-11-02");

    const [ics] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Add to calendar" }).click()]);
    expect(ics.suggestedFilename()).toMatch(/\.ics$/);
    const calendar = (await readDownload(ics)).toString("utf8");
    expect(calendar.match(/BEGIN:VEVENT/g)).toHaveLength(7);
    expect(calendar).toContain("DTSTART:20261102T090000");
    expect(calendar).toContain("DTSTART:20261108T090000");

    const [csv] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download CSV" }).click()]);
    const rows = (await readDownload(csv)).toString("utf8").trim().split("\r\n");
    expect(rows).toHaveLength(8);
    expect(rows[1]).toContain('"2026-11-02","Monday","X"');
  });

  test("Open in X opens the composer with the first post", async ({ page }) => {
    const opened: string[] = [];
    await page.context().route(/x\.com/, (route) => {
      opened.push(route.request().url());
      return route.fulfill({ status: 200, contentType: "text/html", body: "ok" });
    });
    await page.getByRole("button", { name: "Open in X" }).first().click();
    await expect.poll(() => opened.length).toBeGreaterThan(0);
    const url = new URL(opened[0]);
    expect(url.origin + url.pathname).toBe("https://x.com/intent/post");
    expect(url.searchParams.get("text")).toBe(`1/7 ${SAMPLE_THREAD[0].text}`);
  });
});

test.describe("clips and images", () => {
  test("a clip saves as a 1080 by 1350 image", async ({ page }) => {
    await page.goto("/studio");
    await page.getByRole("button", { name: "Load the sample output" }).click();
    await page.getByRole("tab", { name: "Clips" }).click();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Save quote 1 as an image" }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^krazelo-quote-.*\.png$/);
    const png = await readDownload(download);
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect(png.readUInt32BE(16)).toBe(1080);
    expect(png.readUInt32BE(20)).toBe(1350);
  });
});

test.describe("restyle", () => {
  test("rewrites all five sections in the new tone from the same source", async ({ page }) => {
    const requests: Array<Record<string, unknown>> = [];
    await mockGenerate(page, requests);
    await page.goto("/studio");
    await page.getByLabel("YouTube link").fill("https://youtu.be/dQw4w9WgXcQ");
    await page.getByRole("button", { name: "Write my posts" }).click();
    await expect(page.getByText(/Finished in/)).toBeVisible();

    await page.getByRole("button", { name: "Restyle" }).click();
    await page.getByRole("button", { name: /^Tone:/ }).click();
    await page.getByRole("menuitemradio", { name: /Punchy/ }).click();
    await page.getByRole("button", { name: "Rewrite everything" }).click();

    await expect.poll(() => requests.length).toBe(2);
    expect(requests[1].tone).toBe("Punchy Operator (Short Sentences)");
    expect(requests[1].sections).toHaveLength(5);
    // The transcript the server already holds is reused, not fetched again.
    expect(requests[1].sourceId).toBe("yt:test");
  });
});

test.describe("keyboard", () => {
  test("? lists shortcuts, number keys switch tabs, N starts over", async ({ page }) => {
    await page.goto("/studio");
    await page.getByRole("button", { name: "Load the sample output" }).click();

    await page.keyboard.press("?");
    await expect(page.getByRole("heading", { name: "Keyboard shortcuts" })).toBeVisible();
    await page.keyboard.press("Escape");

    await page.keyboard.press("3");
    await expect(page.getByRole("tab", { name: "LinkedIn" })).toHaveAttribute("aria-selected", "true");

    await page.keyboard.press("n");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("What are we writing from?");
  });

  test("keys typed into a post do not switch tabs", async ({ page }) => {
    await page.goto("/studio");
    await page.getByRole("button", { name: "Load the sample output" }).click();
    await page.getByRole("tab", { name: "X thread" }).click();
    await page.getByRole("textbox", { name: "Post 1" }).press("3");
    await expect(page.getByRole("tab", { name: "X thread" })).toHaveAttribute("aria-selected", "true");
  });

  test("Ctrl+K searches the history", async ({ page }) => {
    await page.goto("/studio");
    await page.getByRole("button", { name: "Load the sample output" }).click();
    await page.keyboard.press("Control+k");
    const search = page.getByRole("searchbox", { name: "Search history" });
    await expect(search).toBeFocused();
    await search.fill("zzzz");
    await expect(page.getByText("Nothing in your history matches that.")).toBeVisible();
    await search.fill("onboarding");
    await expect(page.getByRole("button", { name: /^Why our onboarding/ })).toBeVisible();
  });
});

test.describe("first visit", () => {
  test("the tip can be dismissed and stays dismissed", async ({ page }) => {
    await page.goto("/studio");
    await expect(page.getByText("First time? Paste a link")).toBeVisible();
    await page.getByRole("button", { name: "Got it" }).click();
    await expect(page.getByText("First time? Paste a link")).toHaveCount(0);
    await page.reload();
    await expect(page.getByLabel("YouTube link")).toBeVisible();
    await expect(page.getByText("First time? Paste a link")).toHaveCount(0);
  });
});

test.describe("share links", () => {
  test("a shared link opens a read-only copy in a browser that has never seen the work", async ({ page, context, browser }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/studio");
    await page.getByRole("button", { name: "Load the sample output" }).click();
    await page.getByRole("button", { name: "Copy a link to share these posts" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Link copied" })).toBeVisible();

    const link = await page.evaluate(() => navigator.clipboard.readText());
    expect(link).toContain("/share#");

    // A brand-new session has no saved history, so everything it shows must have come from the link.
    const stranger = await browser.newContext();
    const viewer = await stranger.newPage();
    await viewer.goto(link);
    await expect(viewer.getByText("Shared with you")).toBeVisible();
    await expect(viewer.getByRole("heading", { level: 1 })).toHaveText("Why our onboarding went from 14 days to 3");
    await expect(viewer.locator("article[aria-label^='Post ']")).toHaveCount(7);
    await expect(viewer.getByRole("link", { name: "Try Krazelo" })).toHaveAttribute("href", "/studio");
    await stranger.close();
  });

  test("a link that was cut short says so instead of showing nothing", async ({ page }) => {
    await page.goto("/share#this-is-not-a-real-payload");
    await expect(page.getByRole("heading", { name: "This link doesn't open" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Make your own" })).toBeVisible();
  });
});

test.describe("brand kit", () => {
  test("shows the handle and headline on previews, and sends the writing settings with the next run", async ({ page }) => {
    const requests: Array<Record<string, unknown>> = [];
    await mockGenerate(page, requests);
    await page.goto("/studio");

    await page.getByRole("button", { name: "Brand kit" }).click();
    await page.getByLabel("Your name").fill("Dana Reyes");
    await page.getByLabel("Handle").fill("@danareyes");
    await page.getByLabel("LinkedIn headline").fill("Founder at Acme");
    await page.getByLabel("Words to avoid").fill("leverage, circle back");
    await page.getByLabel("Newsletter sign-off").fill("Until next week, Dana");
    await expect(page.getByLabel("Handle")).toHaveValue("danareyes");
    await page.keyboard.press("Escape");

    await page.getByLabel("YouTube link").fill("https://youtu.be/dQw4w9WgXcQ");
    await page.getByRole("button", { name: "Write my posts" }).click();
    await expect(page.getByText(/Finished in/)).toBeVisible();

    expect(requests[0].brand).toEqual({ avoidWords: "leverage, circle back", signOff: "Until next week, Dana" });

    await page.getByRole("tab", { name: "X thread" }).click();
    await expect(page.getByText("@danareyes").first()).toBeVisible();
    await page.getByRole("tab", { name: "LinkedIn" }).click();
    await expect(page.getByText("Founder at Acme")).toBeVisible();
  });

  test("flags a word the writer avoids, and the flag clears when it is removed", async ({ page }) => {
    await page.goto("/studio");
    await page.getByRole("button", { name: "Brand kit" }).click();
    await page.getByLabel("Words to avoid").fill("onboarding");
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Load the sample output" }).click();
    await page.getByRole("tab", { name: "X thread" }).click();
    const post = page.getByRole("textbox", { name: "Post 1" });
    await post.fill("We rebuilt onboarding from scratch.");
    await expect(page.getByText("Uses a word you avoid: onboarding.")).toBeVisible();
    await post.fill("We rebuilt setup from scratch.");
    await expect(page.getByText("Uses a word you avoid")).toHaveCount(0);
  });
});

test.describe("more formats", () => {
  async function generated(page: import("@playwright/test").Page, requests: Array<Record<string, unknown>> = []) {
    await mockGenerate(page, requests);
    await page.goto("/studio");
    await page.getByLabel("YouTube link").fill("https://youtu.be/dQw4w9WgXcQ");
    await page.getByRole("button", { name: "Write my posts" }).click();
    await expect(page.getByText(/Finished in/)).toBeVisible();
  }

  test("adds a blog article from the same video, without writing the other formats again", async ({ page }) => {
    const requests: Array<Record<string, unknown>> = [];
    await generated(page, requests);

    await page.getByRole("button", { name: "Add a format" }).click();
    await page.getByRole("menuitem", { name: /Blog article/ }).click();

    await expect(page.getByRole("tab", { name: "Article" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("textbox", { name: "Blog article" })).toHaveValue(/^# We deleted the setup wizard/);
    await expect(page.getByText(/^\d+ words$/)).toBeVisible();

    expect(requests).toHaveLength(2);
    expect(requests[1].sections).toEqual(["article"]);
    // The transcript the server already holds is reused.
    expect(requests[1].sourceId).toBe("yt:test");
    // The other tabs keep what they had.
    await page.getByRole("tab", { name: "X thread" }).click();
    await expect(page.getByRole("textbox", { name: "Post 1" })).toHaveValue(/Our median customer/);
  });

  test("YouTube chapters are checked, and captions are counted against each platform's limit", async ({ page }) => {
    await generated(page);

    await page.getByRole("button", { name: "Add a format" }).click();
    await page.getByRole("menuitem", { name: /YouTube description/ }).click();
    await expect(page.getByRole("textbox", { name: "YouTube description" })).toHaveValue(/Chapters\n0:00 /);
    await expect(page.getByText("6 chapters")).toBeVisible();

    await page.getByRole("button", { name: "Add a format" }).click();
    await page.getByRole("menuitem", { name: /Short captions/ }).click();
    await expect(page.getByRole("textbox", { name: "Threads caption" })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Bluesky caption" })).toHaveValue(/Activation went from 19%/);
    await expect(page.getByText(/^\d+\/300$/)).toBeVisible();

    // Past the limit, the counter turns red.
    await page.getByRole("textbox", { name: "Bluesky caption" }).fill("x".repeat(320));
    await expect(page.getByText("320/300")).toHaveClass(/text-live/);
  });

  test("added formats are saved with the work, and included in the Markdown download", async ({ page }) => {
    await generated(page);
    await page.getByRole("button", { name: "Add a format" }).click();
    await page.getByRole("menuitem", { name: /Blog article/ }).click();
    await expect(page.getByRole("textbox", { name: "Blog article" })).toBeVisible();

    await page.reload();
    await expect(page.getByRole("tab", { name: "Article" })).toBeVisible();

    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /Download \.md/ }).click()]);
    const md = (await readDownload(download)).toString("utf8");
    expect(md).toContain("## Blog article");
    expect(md).toContain("### We deleted the setup wizard and activation more than doubled");
  });

  test("the menu offers only what has not been added yet", async ({ page }) => {
    await generated(page);
    await page.getByRole("button", { name: "Add a format" }).click();
    await expect(page.getByRole("menuitem")).toHaveCount(3);
    await page.getByRole("menuitem", { name: /Blog article/ }).click();
    await page.getByRole("button", { name: "Add a format" }).click();
    await expect(page.getByRole("menuitem")).toHaveCount(2);
  });

  test("a sample has no source to write from, so it does not offer more formats", async ({ page }) => {
    await page.goto("/studio");
    await page.getByRole("button", { name: "Load the sample output" }).click();
    await expect(page.getByRole("button", { name: "Add a format" })).toHaveCount(0);
  });
});
