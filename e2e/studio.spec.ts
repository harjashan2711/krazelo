import { expect, test } from "@playwright/test";
import { SAMPLE_LINKEDIN, SAMPLE_NEWSLETTER, SAMPLE_THESIS, SAMPLE_THREAD } from "../lib/mock-fixtures";
import { mockGenerate } from "./helpers";

test.describe("landing page", () => {
  test("shows the promise and a working proof strip", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("One video");

    const strip = page.getByRole("slider", { name: "Playhead position in the sample talk" });
    await expect(strip).toBeVisible();
    await strip.focus();
    await strip.press("Home");
    await expect(strip).toHaveValue("0");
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
  test("asks whose video it is, defaults to someone else's, and sends the choice", async ({ page }) => {
    const requests: Array<{ perspective?: string; perspectiveSource?: string }> = [];
    await mockGenerate(page, requests);
    await page.goto("/studio");
    await page.getByLabel("YouTube link").fill("youtu.be/dQw4w9WgXcQ");

    const chip = page.getByRole("button", { name: /Whose video: Auto, Someone else's/ });
    await expect(chip).toBeVisible();
    await page.getByRole("button", { name: "Write my posts" }).click();
    await expect(page.getByRole("textbox", { name: "Post 1" })).toBeVisible();
    expect(requests[0]).toMatchObject({ perspective: "other" });

    // Choosing "my own video" is the person's call, and is sent as such.
    await page.getByRole("button", { name: "New video" }).click();
    await page.getByLabel("YouTube link").fill("youtu.be/dQw4w9WgXcQ");
    await page.getByRole("button", { name: /Whose video/ }).click();
    await page.getByRole("menuitemradio", { name: /My own video/ }).click();
    await page.getByRole("button", { name: "Write my posts" }).click();
    await expect(page.getByRole("textbox", { name: "Post 1" })).toBeVisible();
    expect(requests[1]).toMatchObject({ perspective: "own" });
  });

  test("a pasted transcript starts as someone else's, and Mine can be chosen", async ({ page }) => {
    const requests: Array<{ perspective?: string; perspectiveSource?: string }> = [];
    await mockGenerate(page, requests);
    await page.goto("/studio?mode=paste");
    await page.getByLabel("Transcript").fill("[0:00] I started writing the solution in plain English. [0:25] Then I tried breaking things on purpose.");
    await expect(page.getByRole("button", { name: /Whose video: Auto, Someone else's/ })).toBeVisible();
    await page.getByRole("button", { name: "Write my posts" }).click();
    await expect(page.getByRole("textbox", { name: "Post 1" })).toBeVisible();
    expect(requests[0]).toMatchObject({ perspective: "other", perspectiveSource: "auto" });

    await page.getByRole("button", { name: "New video" }).click();
    await page.getByRole("button", { name: "Paste a transcript instead" }).click();
    await page.getByLabel("Transcript").fill("[0:00] Another transcript that is mine, about humming at red lights every morning.");
    await page.getByRole("button", { name: /Whose video/ }).click();
    await page.getByRole("menuitemradio", { name: /My own video/ }).click();
    await page.getByRole("button", { name: "Write my posts" }).click();
    await expect(page.getByRole("textbox", { name: "Post 1" })).toBeVisible();
    expect(requests[1]).toMatchObject({ perspective: "own", perspectiveSource: "user" });
  });

  test("flags a line the talk does not back, and lets the person keep it", async ({ page }) => {
    await page.route("**/api/source", (route) => route.fulfill({ json: { ready: true } }));
    const sentence = SAMPLE_THREAD[0].text;
    await page.route("**/api/generate", (route) => {
      const events = [
        { type: "meta", meta: { sourceId: "yt:t", videoId: "dQw4w9WgXcQ", videoTitle: "A talk", videoAuthor: "Chan", origin: "captions", hasTiming: false, usedShowNotesOnly: false, wordCount: 10, transcript: [] } },
        { type: "section", section: "thread", data: SAMPLE_THREAD, final: true },
        {
          type: "flags",
          kind: "claim",
          sections: ["thread"],
          flags: [{ kind: "claim", section: "thread", index: 0, sentence, reason: "authority", detail: "The speaker cited research for a different point, not this one.", severity: "high" }],
        },
        { type: "done", timings: { total: 1000 } },
      ];
      return route.fulfill({ status: 200, contentType: "application/x-ndjson", body: events.map((e) => JSON.stringify(e)).join("\n") + "\n" });
    });
    await page.goto("/studio");
    await page.getByLabel("YouTube link").fill("youtu.be/dQw4w9WgXcQ");
    await page.getByRole("button", { name: "Write my posts" }).click();

    const summary = page.getByRole("status").filter({ hasText: "need a look" }).or(page.getByRole("status").filter({ hasText: "needs a look" }));
    await expect(summary).toContainText("1 line needs a look: Thread 1");
    await expect(page.getByRole("tab", { name: /X thread/ })).toContainText("1");
    await expect(page.getByText("Source not in the talk.")).toBeVisible();

    await page.getByRole("button", { name: "Keep it" }).click();
    await expect(summary).toBeHidden();
    await expect(page.getByText("Source not in the talk.")).toBeHidden();
  });

  test("rewrites a flagged line from the transcript, sending the transcript id", async ({ page }) => {
    await page.route("**/api/source", (route) => route.fulfill({ json: { ready: true } }));
    const sentence = SAMPLE_THREAD[0].text;
    await page.route("**/api/generate", (route) => {
      const events = [
        { type: "meta", meta: { sourceId: "yt:t", videoId: "dQw4w9WgXcQ", videoTitle: "A talk", videoAuthor: "Chan", origin: "captions", hasTiming: false, usedShowNotesOnly: false, wordCount: 10, transcript: [] } },
        { type: "section", section: "thread", data: SAMPLE_THREAD, final: true },
        { type: "flags", kind: "claim", sections: ["thread"], flags: [{ kind: "claim", section: "thread", index: 0, sentence, reason: "number", detail: "No figure like this in the talk.", severity: "high" }] },
        { type: "done", timings: { total: 1000 } },
      ];
      return route.fulfill({ status: 200, contentType: "application/x-ndjson", body: events.map((e) => JSON.stringify(e)).join("\n") + "\n" });
    });
    let refine: { ground?: { sourceId: string; problems: Array<{ sentence: string }> } } | undefined;
    await page.route("**/api/refine", (route) => {
      refine = route.request().postDataJSON();
      return route.fulfill({ json: { text: "A cleaner first post." } });
    });
    await page.goto("/studio");
    await page.getByLabel("YouTube link").fill("youtu.be/dQw4w9WgXcQ");
    await page.getByRole("button", { name: "Write my posts" }).click();

    await page.getByRole("button", { name: "Rewrite from transcript" }).click();
    await expect(page.getByRole("textbox", { name: "Post 1" })).toHaveValue("A cleaner first post.");
    expect(refine?.ground?.sourceId).toBe("yt:t");
    expect(refine?.ground?.problems[0].sentence).toBe(sentence);
    // The new text no longer contains the flagged sentence, so the flag is gone.
    await expect(page.getByText("Number not in the talk.")).toBeHidden();
  });

  test("a spent daily allowance is explained, with the sample to look at meanwhile", async ({ page }) => {
    await page.route("**/api/source", (route) => route.fulfill({ json: { ready: false } }));
    await page.route("**/api/generate", (route) =>
      route.fulfill({
        status: 503,
        json: { error: "Krazelo has reached its daily AI limit. It resets within 24 hours, so please try again then.", code: "daily-limit", action: "sample" },
      })
    );
    await page.goto("/studio");
    await page.getByLabel("YouTube link").fill("youtu.be/dQw4w9WgXcQ");
    await page.getByRole("button", { name: "Write my posts" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "daily AI limit" })).toBeVisible();
    await expect(page.getByLabel("YouTube link")).toHaveValue(/dQw4w9WgXcQ/);
    await page.getByRole("button", { name: "Look at the sample output" }).click();
    await expect(page.getByRole("textbox", { name: "Post 1" })).toBeVisible();
  });

  test("says so when a lighter model wrote a section", async ({ page }) => {
    await page.route("**/api/source", (route) => route.fulfill({ json: { ready: true } }));
    await page.route("**/api/generate", (route) => {
      const events = [
        { type: "meta", meta: { sourceId: "yt:t", videoId: "dQw4w9WgXcQ", videoTitle: "A talk", videoAuthor: "Chan", origin: "captions", hasTiming: false, usedShowNotesOnly: false, wordCount: 10, transcript: [] } },
        { type: "section", section: "thread", data: SAMPLE_THREAD, final: true },
        { type: "notice", code: "lighter-model", sections: ["thread"], reason: "daily-limit" },
        { type: "done", timings: { total: 1000 } },
      ];
      return route.fulfill({ status: 200, contentType: "application/x-ndjson", body: events.map((e) => JSON.stringify(e)).join("\n") + "\n" });
    });
    await page.goto("/studio");
    await page.getByLabel("YouTube link").fill("youtu.be/dQw4w9WgXcQ");
    await page.getByRole("button", { name: "Write my posts" }).click();
    const banner = page.getByRole("status").filter({ hasText: "lighter one" });
    await expect(banner).toContainText("the X thread");
    await banner.getByRole("button", { name: "Dismiss" }).click();
    await expect(banner).toBeHidden();
  });

  test("accepts a link typed without https://", async ({ page }) => {
    await mockGenerate(page);
    await page.goto("/studio");
    const input = page.getByLabel("YouTube link");
    await input.fill("youtu.be/dQw4w9WgXcQ");
    await page.getByRole("button", { name: "Write my posts" }).click();
    await expect(page.getByRole("textbox", { name: "Post 1" })).toBeVisible();
  });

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

  test("a copy button confirms in place, then resets", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await mockGenerate(page);
    await page.goto("/studio");
    await page.getByLabel("YouTube link").fill("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    await page.getByRole("button", { name: "Write my posts" }).click();
    await expect(page.getByText(/Finished in 4 seconds/)).toBeVisible();

    const copy = page.getByRole("button", { name: "Copy thread" });
    await copy.click();
    await expect(page.getByRole("button", { name: "Copied" }).first()).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(SAMPLE_THREAD[0].text);
    await expect(copy).toBeVisible({ timeout: 3000 });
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
    // The header can carry its own "Sign in" link when accounts are switched on, so look inside the message.
    await expect(page.getByRole("alert").filter({ hasText: "free tries" }).getByRole("link", { name: "Sign in" })).toHaveAttribute("href", /\/login/);
  });

  test("exports the finished posts as Markdown", async ({ page }) => {
    await page.goto("/studio");
    await page.getByRole("button", { name: "Load the sample output" }).click();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: /Download \.md/ }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^krazelo-.*\.md$/);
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
    // Reopened work lands on the week plan; the thread is one tab away.
    await expect(page.getByRole("tab", { name: "Week plan" })).toHaveAttribute("aria-selected", "true");
    await page.getByRole("tab", { name: "X thread" }).click();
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

test("light is the default theme, in the studio as on the landing page", async ({ page }) => {
  await page.goto("/studio");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("the theme choice survives a reload", async ({ page }) => {
  await page.goto("/studio");
  await page.getByRole("button", { name: /Switch to (dark|light) theme/ }).click();
  const chosen = await page.locator("html").getAttribute("data-theme");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", chosen ?? "");
});
