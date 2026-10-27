# ScriptMatrix: plan to a finished product

## Progress (2026-10-27)

| Phase | State |
|---|---|
| 1 A place to work | **Done**, except two items noted below |
| 2 Quality evals | **Done**. Baseline accepted: every target met on two runs in a row |
| 3 Accounts and billing | Waiting for you: follow `SETUP_ACCOUNTS.md`, then I test it end to end |
| 4 Uploads | Waiting for a Groq key (also in `SETUP_ACCOUNTS.md`) |
| 5 Formats, brand kit, sharing | **Built and tested with the AI mocked.** The new prompts and formats are **not yet checked against the live AI** (see below) |
| 6 Launch | Waiting for your hosting, domain and Gemini-tier decisions |

**Phase 1 differences from the plan.** The `C` key to copy the focused post was dropped (there is no reliable notion of a focused post; `1` to `6`, `N`, `?` and Ctrl+K are in). Week-plan days move with up and down buttons rather than dragging, which also works from the keyboard. The design review with the `impeccable` and `taste-skill` reviewers has not been run; I reviewed the new screens myself at desktop and phone width in both themes instead.

**What the evals found.** The first run scored 0/4 on quote verification for two talks. The cause was my own test data: the caption library had returned an Arabic track for one talk, so no English quote could match. The fetcher now requests English and refuses anything else. With correct inputs every target passed, and an independent re-check of all 20 "Verified" quotes against the full transcripts found none that were wrong. Free-tier Gemini was "busy" on some runs, so the runner waits and retries instead of scoring it as a quality failure.

**Phase 5 and the output-quality pass (2026-10-27, later).** You said the output was not up to the mark; reading real posts agreed. They were accurate but flat: threads of short fact lines with no hook, one-paragraph newsletters, "50000 dollars", an engagement-bait question at the end. Changes: a craft section in the prompts (one speaker voice, tension first, a real hook, skimmable LinkedIn, four-paragraph newsletters), a number formatter that runs on posts but never on quotes, a clean Markdown export that links each post to its second, new craft targets in the evals, and the Phase 5 features: read-only share links (the posts travel inside the link, no server), a brand kit (handle, headline, words to avoid, sign-off), and three formats added on request (blog article, YouTube description with validated chapters, captions cut to Threads, Bluesky and Instagram limits).

**What is verified and what is not.** Measured before and after on the five talks: newsletters well-shaped 0/5 to 5/5, number slips 14 to 0. Everything else about the new prompts, and all three new formats, is unverified against the live AI, because **the free Gemini tier allows 20 requests a day on the writing model** and I used the day's allowance. Once it ran out the app quietly fell back to the smaller model, so the thread and LinkedIn numbers from that run describe the fallback, not the new prompts. The eval runner now refuses to score anything after the limit is hit. To verify: run `npm run evals` after the limit resets (or on a paid key), then `evals:accept` if the targets pass. The tests for the new formats check the rules the code enforces (chapter rules, length limits, removing a pull quote that is not verbatim), not the writing itself.

**A real race found and fixed along the way.** With two route files, changing the address while working could make the open work vanish. One route (`/studio/[[...id]]`) now serves both addresses and the address is re-asserted if the router rewrites it. 84 of 84 browser tests pass (28 tests, three runs) on a production build.

Written 2026-10-27, after the redesign. Basis: the running site driven with Playwright (sample, a live YouTube run, a pasted-transcript run, reloads), the code, and a scan of comparable tools. Budget is still $0 until paying customers exist; every paid item below is marked.

## Where it stands

The core works and now looks good. A YouTube link or a pasted transcript turns into five formats in about 18 to 21 seconds on the free Gemini tier, every post cites its second, and quotes are checked. What is missing is everything that makes it a product people pay for and come back to: a permanent home for their work, real accounts and billing, more ways in (uploads), more ways out (more formats, publishing), and the plumbing to run it in public (hosting, error tracking, analytics, quality checks).

### Problems found today

| # | Problem | Seen how |
|---|---|---|
| 1 | **Reloading the studio loses the open work.** It goes back to the start screen; the posts are only recoverable from History. | Loaded the sample, pressed reload. |
| 2 | **No address for a piece of work.** Everything lives at `/studio`, so nothing can be bookmarked, shared or reopened from a link. | URL never changes. |
| 3 | **The headline promises "a week of posts", but the product gives five formats, not a week.** There is no schedule, no day-by-day plan. | Landing hero vs studio output. |
| 4 | **Only YouTube or pasted text.** No audio or video upload, no podcast feed. Every comparable tool takes files. | Input options. |
| 5 | **Accounts and billing are written but never run against real services.** | Carried over from PLAN.md; still no keys. |
| 6 | **Not deployable for money yet.** Vercel Hobby forbids commercial use. | PLAN.md. |
| 7 | **No measurement.** No error tracking, no product analytics, no record of output quality, so there is no way to know if a change made posts better or worse. | No such code. |
| 8 | **The guest limit is in memory**, so on a serverless host it resets per instance and the Gemini key can be drained. | `lib/server/ratelimit.ts`. |
| 9 | **Browser tests mock the AI.** Nothing checks real output quality automatically. | `e2e/studio.spec.ts`. |
| 10 | **Design review pass from the redesign is still open** (`impeccable`, `taste-skill`). | REDESIGN_PLAN.md status. |

## What comparable tools do

Third-party pricing pages disagree with each other, so treat the numbers as rough.

| Tool | What it is | What to learn |
|---|---|---|
| **Castmagic** | Upload or link audio/video, get transcripts, show notes, articles, newsletters and social posts. Reported around $21 to $79 a month annually, priced by transcription hours, 60+ languages, many input sources (files, YouTube, RSS, Zoom). | Uploads and many input sources are table stakes. Pricing by hours of audio is the norm. A long list of output types. |
| **Typefully** | A writing and scheduling tool for X, LinkedIn, Threads, Bluesky and more, with previews while you write. Reported from about $8 to $39 a month. | Writers want to schedule, not just copy. Platform-accurate previews matter (ScriptMatrix already does this well). |
| **Repurpose AI, AutoRepurpose, Re-Engage** | Cheap tools that turn a transcript or a YouTube link into LinkedIn posts and X threads. Some as low as $6 to $15 a month or a one-time fee. | Plain "YouTube to thread" is a commodity at low prices. ScriptMatrix must win on trust and finish, not on the basic conversion. |
| **Repurpose.io** | Clips and auto-publishing of video to other platforms. | Out of scope (video clips), but shows the value of auto-publishing. |

**Where ScriptMatrix can win:** none of these lead with grounding. Timestamps on every line, word-for-word quote checks and machine-phrase flags are a real difference, and the "Lit stage" studio already makes it visible. The plan below keeps that at the centre and closes the gaps that make it feel unfinished.

## What "finished" means

A stranger can find the site, sign in, upload a recording or paste a link, get a week of grounded posts they would actually publish, schedule or post them, come back next week to the same place, and pay when they hit the free limit. And we can see when something breaks or when output quality drops.

## The plan

Six phases. Phases 1 and 2 can be done entirely by me now. Phases 3 onward each have a short list of things only you can do (accounts, keys); I will prepare everything around them.

### Phase 1: Make the studio a place to work (about 2 to 3 days)

1. **Every piece of work gets its own address: `/studio/[id]`.** Reload, back button and bookmarks reopen it. History items link to it. Fixes problems 1 and 2.
2. **A "Week plan" tab** that turns the outputs into seven days: thread on Monday, LinkedIn on Tuesday, a hook-led post, a clip quote, the newsletter, and so on. Days can be dragged, and each card says where it goes and has its copy button. This is what the headline promises (problem 3).
3. **Export the week:** a `.ics` calendar file with each post as an event (text in the description), plus Markdown and CSV. Free, and it works with any calendar.
4. **"Open in X" / "Open in LinkedIn"** buttons that open the platform's composer with the text filled in where the platform allows it (X's intent link does; LinkedIn only takes a URL, so it copies the text and opens the share page). Free, no API.
5. **Rewrite the whole set** in a different tone or for a different audience in one click, keeping the source.
6. **First-run guidance:** a three-step hint on first visit (paste, watch, copy), dismissible, never shown again.
7. **Keyboard shortcuts:** `⌘K` for history search, `⌘Enter` to write, `C` to copy the focused post, `1` to `6` for tabs, with a `?` sheet.
8. **Quote cards:** export a clip quote as a 1080×1350 image (quote, name, timestamp, the strip) for Instagram and LinkedIn, rendered in the browser.
9. **Close the design review** from the redesign with the `impeccable` and `taste-skill` passes, and fix what they find.

Done when: reload keeps your work, a week plan exists and exports to a calendar, and all tests pass, including new ones for each item.

### Phase 2: Measure quality before adding more (about 1 to 2 days)

1. **A golden set:** five real public talks of different lengths and styles (and one with no captions), with saved transcripts so runs are repeatable.
2. **An eval script** (`npm run evals`) that generates for the golden set and scores each output automatically: quote verification rate, share of posts that cite a timestamp, posts over the X limit, banned machine phrases, a LinkedIn opening that fits before the fold, time to first text and total time. It writes a report and compares it with the previous run.
3. **Prompt tuning against that report**, not by feel. Target: at least 90% of clip quotes Verified, no posts over limit, no banned phrases in a first draft.
4. **Run the evals in CI** once Git has a remote, so a prompt change that makes things worse is caught.

Done when: there is a baseline report and the targets are met or the gaps are written down.

### Phase 3: Real accounts, real limits, real money (about 2 to 3 days of my work)

**You do (about 30 minutes, free):** create a Supabase project and a Stripe sandbox, and paste their keys into `.env.local`. I will write a step-by-step checklist.

**I do:**
1. Run the schema migration, then test sign-in by magic link end to end.
2. **Move the guest limit and plan quotas into the database** so they hold across server instances (problem 8).
3. Sync history to the account, so work follows the user across devices; `/studio/[id]` loads from the database when signed in.
4. Stripe Checkout, the billing portal and the webhook tested in the sandbox with test cards, including cancel, downgrade and a failed payment.
5. An **account page:** plan, usage this month, billing, export all my data, delete my account.
6. Transactional emails through Resend's free tier: sign-in link, welcome, receipt, "you are near your limit".
7. **Pricing based on hours of audio as well as videos**, in line with the market, since uploads cost us transcription time. Still launch estimates until you decide.

Done when: a test user can sign up, hit the free limit, upgrade with a test card, and see the new limit, all checked by automated browser tests against the sandbox.

### Phase 4: More ways in (about 2 to 3 days)

1. **Upload audio or video files.** Transcribe with Groq's hosted Whisper. Its free tier is reported at about 8 hours of audio a day with a 25 MB file cap (check the official limits page before relying on it). Large files are trimmed to audio in the browser and sent in pieces. Word-level timestamps keep the "Said at" grounding.
2. **Podcast RSS:** paste a feed and pick an episode.
3. **Other links:** Loom, Vimeo and direct audio URLs where a transcript or audio file can be fetched.
4. **Languages:** detect the spoken language and write the posts in it, or in a language the user picks.
5. Clear progress for long files (upload, transcribe, write), with an honest time estimate.

Done when: a 60-minute MP3 and a podcast episode both produce grounded posts, with tests on short fixture files.

### Phase 5: More ways out (about 2 days)

1. New formats, chosen per run: **blog article** (with headings and pull quotes), **YouTube description with chapters**, **show notes**, **Instagram / TikTok caption**, **Threads and Bluesky** (with their own limits).
2. A **Brand kit:** name, handle, headline, avatar, saved voices, words to always or never use. It feeds every prompt and every preview.
3. **Share a read-only link** to a set of posts (for a client or a co-founder to review), with comments later.

Done when: each format has a preview shaped like its platform and an eval check in the golden set.

### Phase 6: Launch readiness (about 2 days of my work)

**You decide:**
- **Hosting.** Vercel Hobby cannot be used commercially. Options: Vercel Pro (paid, simplest), or Cloudflare Workers through OpenNext, which is cheap or free but needs checking: whether the free plan allows commercial use, the 3 MB worker size limit on the free plan, and support for this app's Next.js 16 features. I will test a Cloudflare build before you choose.
- **A domain** (the only unavoidable cost, roughly $10 to $15 a year).
- **Switching Gemini to the paid tier** before real customers' transcripts go through it, as the privacy page requires.

**I do:**
1. Error tracking (Sentry free tier) and product analytics (PostHog free tier), both disclosed on the privacy page, with no session recording of post text.
2. An uptime check and a status line in the studio when the AI provider is down.
3. **Free tools pages for search traffic:** an X thread character counter, a LinkedIn fold checker, and a YouTube transcript viewer. Each is useful alone and leads into the studio.
4. SEO basics on every page, a changelog page, and comparison pages that stay factual.
5. An accessibility audit (keyboard, screen reader, contrast) and a performance budget (studio first load measured on a mid-range phone).
6. Legal: update privacy and terms for accounts, payments, uploads and analytics, and flag them for a lawyer's read before charging.

Done when: the site is live on a real domain, a real payment can go through, and errors and usage are visible on dashboards.

### Later (after launch, driven by real users)

Scheduling straight to X and LinkedIn (needs their APIs; X's API costs money), team workspaces, a Chrome extension ("turn this video into posts" on any YouTube page), a public API.

## Order and timing

| When | Phase | Needs you |
|---|---|---|
| Next | 1 Studio as a place to work | No |
| Then | 2 Quality evals | No |
| Then | 3 Accounts and billing | Supabase and Stripe sandbox keys (free) |
| Then | 4 Uploads and more inputs | A Groq API key (free) |
| Then | 5 More formats, brand kit, sharing | No |
| Last | 6 Launch | Hosting choice, a domain, Gemini paid tier |

Roughly two to three weeks of my work in total. Each phase ends with tests passing, screenshots at desktop and phone size in both themes, and a commit, so we can stop or reorder at any point.

## Decisions I made (change any of them)

- Phase 1 before accounts, because losing work on reload and the missing "week" are what a first visitor notices.
- Quality measurement before more formats, so new formats are added against a baseline.
- No scheduling through platform APIs at launch: the `.ics` export and composer links give most of the value for free.
- Pricing moves toward hours of audio once uploads exist, matching the market. The numbers stay estimates until you set them.

## Sources

- Castmagic pricing and features: [creatorstackclub.com](https://www.creatorstackclub.com/software/castmagic/pricing), [hackceleration.com](https://hackceleration.com/labs/castmagic-pricing)
- Typefully features and pricing: [socialrails.com](https://socialrails.com/blog/typefully-pricing), [us.fitgap.com](https://us.fitgap.com/products/058662/typefully), [capterra.com](https://www.capterra.com/p/10015231/Typefully/)
- Repurposing tools roundup: [tryrepurpose.pages.dev](https://tryrepurpose.pages.dev/content-repurposing-tools-comparison), [fueler.io](https://fueler.io/blog/best-ai-content-repurposing-tools-for-social-media-teams)
- Groq Whisper free tier (third-party, verify at console.groq.com/docs/rate-limits): [dev.to](https://dev.to/build996/free-whisper-api-groq-deepgram-assemblyai-compared-562m), [grizzlypeaksoftware.com](https://www.grizzlypeaksoftware.com/articles/p/groq-api-free-tier-limits-in-2026-what-you-actually-get-uwysd6mb)
- Next.js on Cloudflare Workers: [opennext.js.org](https://opennext.js.org/cloudflare), [makerkit.dev](https://makerkit.dev/blog/md/tutorials/best-hosting-nextjs)
