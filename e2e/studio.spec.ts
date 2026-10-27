import { expect, test, type Page } from "@playwright/test";
import {
  SAMPLE_HOOKS,
  SAMPLE_LINKEDIN,
  SAMPLE_NEWSLETTER,
  SAMPLE_THESIS,
  SAMPLE_THREAD,
  SAMPLE_TIMELINE,
  SAMPLE_TRANSCRIPT,
  sampleClips,
} from "../lib/mock-fixtures";
import { countWords } from "../lib/transcript";

const META = {
  sourceId: "yt:test",
  videoId: "dQw4w9WgXcQ",
  videoTitle: "A test talk",
  videoAuthor: "Test Channel",
  origin: "captions",
  hasTiming: true,
  usedShowNotesOnly: false,
  wordCount: countWords(SAMPLE_TRANSCRIPT),
  timeline: SAMPLE_TIMELINE,
  transcript: SAMPLE_TRANSCRIPT,
};

/** A complete, deterministic generation stream built from the sample fixtures. */
function streamBody(): string {
  const events = [
    { type: "stage", stage: "Reading the transcript" },
    { type: "meta", meta: META },
    { type: "stage", stage: "Drafting posts" },
    { type: "section", section: "hooks", data: { thesis: SAMPLE_THESIS, hooks: SAMPLE_HOOKS }, final: true },
    { type: "section", section: "thread", data: SAMPLE_THREAD, final: true },
    { type: "section", section: "linkedin", data: SAMPLE_LINKEDIN, final: true },
    { type: "section", section: "clips", data: sampleClips(), final: true },
    { type: "section", section: "newsletter", data: SAMPLE_NEWSLETTER, final: true },
    { type: "done", timings: { total: 4200 } },
  ];
  return events.map((e) => JSON.stringify(e)).join("\n") + "\n";
}

async function mockGenerate(page: Page) {
  await page.route("**/api/generate", (route) =>
    route.fulfill({ status: 200, contentType: "application/x-ndjson", body: streamBody() })
  );
  // The paste-time prefetch is irrelevant to these flows.
  await page.route("**/api/source", (route) => route.fulfill({ json: { ready: true, title: "A test talk" } }));
}

test.describe("landing page", () => {
  test("shows the promise and a working proof strip", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("One video");

    const strip = page.getByRole("slider", { name: /Sample talk/ });
    await expect(strip).toBeVisible();
    await strip.focus();
    await strip.press("Home");
    await expect(strip).toHaveAttribute("aria-valuenow", "0");
    const first = await page.getByRole("heading", { level: 3 }).filter({ hasText: "It became post" }).innerText();

    await strip.press("End");
    const last = await page.getByRole("heading", { level: 3 }).filter({ hasText: "It became post" }).innerText();
    expect(first).not.toEqual(last);
  });

  test("an invalid link is explained, a valid one opens the studio", async ({ page }) => {
    await mockGenerate(page);
    await page.goto("/");
    await page.getByLabel("YouTube link").fill("not a link");
    await page.getByRole("button", { name: "Write my posts" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "YouTube link" })).toBeVisible();

    await page.getByLabel("YouTube link").fill("https://youtu.be/dQw4w9WgXcQ");
    await page.getByRole("button", { name: "Write my posts" }).click();
    await page.waitForURL("**/studio**");
    await expect(page.getByRole("textbox", { name: "Post 1" })).toBeVisible();
  });

  test("pricing is honest about paid plans", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("Paid plans are not open yet")).toBeVisible();
    await expect(page.getByRole("link", { name: "Start free" })).toBeVisible();
  });
});

test.describe("studio", () => {
  test("streams a full generation into every tab", async ({ page }) => {
    await mockGenerate(page);
    await page.goto("/studio");
    await page.getByLabel("YouTube link").fill("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    await page.getByRole("button", { name: "Write my posts" }).click();

    await expect(page.getByRole("textbox", { name: "Post 1" })).toHaveValue(SAMPLE_THREAD[0].text);
    await expect(page.getByText(/Finished in 4 seconds/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "A test talk" })).toBeVisible();

    await page.getByRole("tab", { name: "LinkedIn" }).click();
    await expect(page.getByRole("textbox", { name: "LinkedIn post" })).toHaveValue(SAMPLE_LINKEDIN);

    await page.getByRole("tab", { name: "Clips" }).click();
    await expect(page.locator("#channel-panel").getByText("Verified")).toHaveCount(4);

    await page.getByRole("tab", { name: "Hooks" }).click();
    await expect(page.getByText(SAMPLE_THESIS)).toBeVisible();

    await page.getByRole("tab", { name: "Newsletter" }).click();
    await expect(page.getByRole("textbox", { name: "Newsletter" })).toHaveValue(SAMPLE_NEWSLETTER);
  });

  test("a rewrite can be undone and redone", async ({ page }) => {
    await page.goto("/studio");
    await page.getByRole("button", { name: "Load the sample output" }).click();
    await page.route("**/api/refine", (route) => route.fulfill({ json: { text: "A much shorter post." } }));

    const post = page.getByRole("textbox", { name: "Post 1" });
    const original = await post.inputValue();
    await page.getByRole("button", { name: "Refine" }).first().click();
    await page.getByRole("button", { name: "Shorter" }).click();
    await expect(post).toHaveValue("A much shorter post.");

    await page.getByRole("button", { name: "Undo rewrite of Post 1" }).click();
    await expect(post).toHaveValue(original);
    await page.getByRole("button", { name: "Redo rewrite of Post 1" }).click();
    await expect(post).toHaveValue("A much shorter post.");
  });

  test("flags machine-sounding phrases and offers a rewrite", async ({ page }) => {
    await page.goto("/studio");
    await page.getByRole("button", { name: "Load the sample output" }).click();
    await page.getByRole("textbox", { name: "Post 1" }).fill("This new flow is a game-changer for everyone.");
    await expect(page.getByText("Sounds machine-made")).toBeVisible();
    await expect(page.getByRole("button", { name: "Rewrite it" })).toBeVisible();
  });

  test("an over-limit post turns its counter red", async ({ page }) => {
    await page.goto("/studio");
    await page.getByRole("button", { name: "Load the sample output" }).click();
    await page.getByRole("textbox", { name: "Post 1" }).fill("x".repeat(300));
    await expect(page.getByText(/^3\d\d\/280$/).first()).toHaveClass(/text-live/);
  });

  test("a refused run points to sign-in", async ({ page }) => {
    await page.route("**/api/generate", (route) =>
      route.fulfill({
        status: 401,
        json: { error: "You have used today's free tries. Create a free account to keep going.", action: "login" },
      })
    );
    await page.route("**/api/source", (route) => route.fulfill({ json: { ready: false } }));
    await page.goto("/studio");
    await page.getByLabel("YouTube link").fill("https://youtu.be/dQw4w9WgXcQ");
    await page.getByRole("button", { name: "Write my posts" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "free tries" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", /\/login/);
  });

  test("exports the finished posts as Markdown", async ({ page }) => {
    await page.goto("/studio");
    await page.getByRole("button", { name: "Load the sample output" }).click();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: /Download \.md/ }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^scriptmatrix-.*\.md$/);
  });

  test("keeps finished work in history", async ({ page }) => {
    await mockGenerate(page);
    await page.goto("/studio");
    await page.getByLabel("YouTube link").fill("https://youtu.be/dQw4w9WgXcQ");
    await page.getByRole("button", { name: "Write my posts" }).click();
    await expect(page.getByText(/Finished in/)).toBeVisible();

    await page.reload();
    await page.getByRole("button", { name: /History/ }).click();
    await page.getByRole("button", { name: /^A test talk/ }).click();
    await expect(page.getByRole("textbox", { name: "Post 1" })).toHaveValue(SAMPLE_THREAD[0].text);
  });

  test("starts on one clear input, with style as three small choices", async ({ page }) => {
    await page.goto("/studio");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("What are we writing from?");
    await expect(page.getByRole("button", { name: "Write my posts" })).toBeDisabled();

    await page.getByRole("button", { name: /^Tone:/ }).click();
    await page.getByRole("menuitemradio", { name: /Punchy/ }).click();
    await expect(page.getByRole("button", { name: "Tone: Punchy" })).toBeVisible();
  });

  test("a link that is not YouTube is explained in the main area", async ({ page }) => {
    await page.goto("/studio");
    await page.getByLabel("YouTube link").fill("https://example.com/video");
    await page.getByRole("button", { name: "Write my posts" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "doesn't look like a YouTube link" })).toBeVisible();
  });

  test("a cited moment opens under its post, and New video starts over", async ({ page }) => {
    await page.goto("/studio");
    await page.getByRole("button", { name: "Load the sample output" }).click();

    const chip = page.getByRole("button", { name: "Said at 1:58" }).first();
    await chip.click();
    await expect(page.getByText(/You said, at/).first()).toBeVisible();
    await chip.click();
    await expect(page.getByText(/You said, at/)).toHaveCount(0);

    await page.getByRole("button", { name: "New video" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("What are we writing from?");
  });
});

test("dark is the default theme", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("the theme choice survives a reload", async ({ page }) => {
  await page.goto("/studio");
  await page.getByRole("button", { name: /Switch to (dark|light) theme/ }).click();
  const chosen = await page.locator("html").getAttribute("data-theme");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", chosen ?? "");
});
