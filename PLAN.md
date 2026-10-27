# ScriptMatrix — project plan

Written 2026-10-26 after auditing the existing app. The app was moved from `C:\code\clip2saas\clip2post` into this folder the same day.

## Status after the first build pass (2026-10-26)

| Phase | State | Notes |
|---|---|---|
| 0 Foundation | **Done, except Git** | Build, lint, typecheck and 36 unit tests pass; current Gemini models; real `.env.example` and README; renamed to ScriptMatrix. Git is still not installed on this machine, so there is no repository or first commit yet. |
| 1 Speed | **Done, bounded by the free tier** | Transcript in about 0.5 s; first text in about 3 to 5 s; whole run 14 to 22 s on a congested free tier (was 60 s+, with a 95 s worst case). Paste-time prefetch, English-first captions raced two ways, no summarize stage, token streaming, hedged second model after 6 s, model health memory, cancel on disconnect. The free Gemini models are sometimes overloaded; that cannot be fixed in code. |
| 2 Restructure | **Done** | The 2,558-line page is now small components, a stream reducer hook, shared `lib/` modules and tests. |
| 3 SaaS backbone | **Written, not verified against live services** | Supabase auth (magic link), Postgres schema with row level security, cloud sync of history, plan quotas, Stripe Checkout, billing portal and a signature-verified webhook. Everything is off until you add keys (see `.env.example`). Verified here: typecheck, the proxy and quota paths with fake settings, and the guest limit. Not verified: a real sign-in, a real checkout, a real webhook. |
| 4 UI redesign | **Done** | New landing page, studio workspace, login, privacy, terms; light and dark themes; independent design review. |
| 5 Uploads | **Not started** | Needs the speech-to-text provider decision (Groq Whisper planned). |
| 6 Launch readiness | **Partly done** | 11 browser tests pass with mocked APIs; production build passes; privacy and terms pages exist (have a lawyer read them before charging); 404 and error pages; social card, sitemap, robots. Still to do: error tracking, uptime check, output-quality evals, deploy. |

### What you need to do next (these need your accounts)

1. Install Git (`winget install Git.Git`), then `git init` and make a first commit.
2. Create a free Supabase project, run `supabase/migrations/20261026000000_init.sql` in its SQL editor, and add the URL and publishable key to `.env.local`.
3. Create a Stripe **sandbox**, make two recurring prices (Creator, Pro) as separate Products, add a webhook for `/api/stripe/webhook`, and add the keys to `.env.local`. Test with Stripe's test card before anything real.
4. Move off Vercel Hobby before taking the first payment (non-commercial plan).
5. Before real customers' transcripts go through Gemini, switch the API key to the paid tier and keep the privacy page honest about it.

## Where things stood before the first build pass

The app works as a single-user demo: paste a YouTube link (or a transcript), get an X thread, LinkedIn essay, opening hooks, clip quotes and a newsletter brief, streamed section by section. Stack: Next.js 16.4.3, React 19.3, Tailwind 4, shadcn (base-nova), Gemini called with raw `fetch`. It is not a SaaS yet: no accounts, no database, no billing, history lives in `localStorage`.

Health check run today:

| Check | Result |
|---|---|
| `tsc --noEmit` | passes |
| `eslint` | 1 error: `setState` inside an effect, `app/page.tsx:376` |
| `vitest` | fails: `tests/vervecast.test.ts` is empty |
| `next build` | fails: `app/api/health/route.ts` is empty ("is not a module"), so the app cannot deploy |
| Version control | none. The folder is not a git repo |

## Problems found

### A. Why content takes so long (all in `app/api/generate/route.ts`)

The request runs four stages, one after another. Nothing reaches the screen until the first stage finishes, and each post only appears once its whole JSON is done.

1. **Transcript fetch is a slow, failing chain (up to ~24 s).** `youtube-transcript` (8 s timeout) → scrape the watch page (8 s) → fetch the caption track (8 s). YouTube blocks cloud/datacenter IPs, so on Vercel this chain often runs to the end and then tells the user to paste the transcript. That's 24 s wasted before an error.
2. **An unnecessary summarize stage (up to 40–80 s).** Transcripts over 36,000 characters (roughly 40+ minutes of speech) are split in three and summarized before any drafting starts. Current Gemini models take a whole 2-hour transcript in a single prompt (~120k chars ≈ 30k tokens), so this stage only adds wait. It also hurts quality: quotes get paraphrased by the summary and then fail the "Verified" check.
3. **No token streaming.** Every section uses a blocking `generateContent` call and waits for the full JSON. The user watches skeletons for the full generation time of each post instead of seeing words appear.
4. **An extra serial LLM call per post.** `sanitizeBannedLines` runs a second Gemini call after the thread and the LinkedIn post whenever a banned phrase slips through.
5. **Model fallback is slow and partly dead.** Each model gets 40 s before the next is tried. The fallback `gemini-2.0-flash` was shut down on 2026-06-01, and `gemini-2.5-flash` is now restricted to existing users. Google recommends `gemini-3.8-flash` / `gemini-3.5-flash-lite`.
6. **Can exceed the 60 s function limit.** Summarize (40 s) + draft (40 s) + sanitize (40 s) is more than `maxDuration = 60`. Vercel kills the function, and everything is lost because history is only saved on the final `done` event.
7. **Nothing is cached.** The same video re-fetches its transcript and regenerates from scratch every time. The full transcript is also sent five times (once per section), paying five times the input tokens and the time to first token.
8. **Work only starts on click.** The transcript could start fetching the moment a URL is pasted.

### B. Product and architecture

9. **Not a SaaS yet:** no auth, no user data in a database, no plans, quotas or billing.
10. **Abusable cost:** the public endpoint uses an in-memory rate limiter, which resets per serverless instance. Anyone can burn the Gemini key.
11. **Scope gap:** you described video/audio → text posts, but only YouTube links and pasted text work. There's no file upload or speech-to-text.
12. **History is fragile:** it's kept in `localStorage`, so it's lost on another device, on clearing data, or when the storage quota fills up.

### C. Code health

13. `app/page.tsx` is one 2,558-line client component with 25+ `useState` hooks. The whole page ships as client JS, there's no server rendering or SEO, and it's hard to change safely.
14. A refactor was started and abandoned. 12 files are empty: `hooks/useGeneration.ts`, `lib/{format,stream-parser,storage,types,verification,quote-card,mock-fixtures}.ts`, `components/vervecast/*`, `app/api/health/route.ts`, `tests/vervecast.test.ts`, `vitest.config.ts`, `README.md`, `.env.example`.
15. Types and constants (tones, audiences) are duplicated between the page and the route.
16. `ai`, `@ai-sdk/google` and `@ai-sdk/openai` are installed but unused. The route hand-rolls the Gemini REST calls.
17. `.gitignore` has `.env*`, which also ignores the `.env.example` template.
18. ~~The name is inconsistent~~ — fixed 2026-10-26: renamed to **ScriptMatrix** in the UI, metadata, logs, `package.json` and `DESIGN.md`. Saved browser history moves over from the old `vervecast_*` keys automatically.

### D. User interface

19. The tool is the homepage. There's no landing page, pricing page, sign-in, dashboard or settings.
20. Light mode only. Controls are hand-styled `<button>`s instead of the installed shadcn components, so states, focus and spacing drift.
21. Results are plain text blocks. Users can't see how a post will actually look on LinkedIn/X (the fold, line breaks, character limits).
22. The good part: `DESIGN.md` already defines a distinctive direction ("Signal to Print", the Source Strip timeline, mineral paper palette, Bricolage/Literata). The redesign should push this further instead of replacing it.

## The plan

### Phase 0 — Foundation (½ day, do first)

- ~~Pick one home for the code~~ — done 2026-10-26: the app now lives in `C:\code\clip2post-saas`.
- Install Git (it is not on this machine: `winget install Git.Git`), then `git init` and make a first commit before changing anything. Push to a private GitHub repo.
- Make `next build` pass: implement or delete the empty `app/api/health/route.ts`.
- **Model IDs** (urgent): replace the hard-coded `gemini-2.5-flash`/`gemini-2.0-flash` defaults with `gemini-3.8-flash` (writing) and `gemini-3.5-flash-lite` (cheap stages), configurable through env.
- Fix the lint error and either delete or implement the empty files. Write a real `.env.example` and add `!.env.example` to `.gitignore`.
- ~~Decide the product name~~ — ScriptMatrix.

### Phase 1 — Make it fast (biggest user-facing win)

Targets: thesis visible in **< 3 s**, first post typing in **< 5 s**, every section done in **< 20 s** for a 60-minute video, repeat videos in **< 1 s**.

1. **Start on paste.** A `/api/source` endpoint fetches the transcript as soon as a valid URL is pasted, so it's usually ready when the user clicks Generate.
2. **Reliable transcripts at $0** (see "Running on $0" below). Order: Supabase cache → YouTube captions (one fast attempt, 4 s) → Supadata free plan → Gemini reading the YouTube link directly → ask the user to paste or upload. The user sees the fallback within seconds, not after 24 s.
3. **Cache.** Store transcripts by video ID in Supabase (`sources` table). Store finished generations so revisits load instantly.
4. **Delete the summarize stage.** Send the full transcript; it fits.
5. **Stream tokens** with the AI SDK (`streamText` + structured output) so each post types out live. Put the transcript first in each prompt, identically, so Gemini's implicit context caching cuts time-to-first-token and cost for sections 2–5.
6. **Right-size models:** flash-lite for hooks, clips and thesis; flash for the LinkedIn essay, thread and newsletter.
7. **Drop the serial sanitize call.** Keep the rules in the prompt. Flag any banned phrase that slips through inline in the editor with a one-click "rewrite" instead of making everyone wait.
8. **Timeouts:** 15 s per model attempt, one fallback model, a hard overall budget under `maxDuration`.
9. **Durable jobs for long work** (uploads, very long videos): run generation as a Vercel Workflow and write each section to Supabase as it lands. The client follows along with Supabase Realtime, so closing the tab or a function timeout loses nothing.
10. **Measure.** Log stage timings (already partly there) to a `generation_events` table and a simple internal dashboard, so speed stays measurable.

### Phase 2 — Restructure the code (alongside Phase 1)

- Split `page.tsx` into server-rendered routes and focused client components (`SourceInput`, `SourceStrip`, `ChannelTabs`, `ThreadEditor`, `LinkedInEditor`, `ClipList`, `RefinePopover`).
- Implement the empty `lib/` modules: shared types, a stream parser, quote verification and formatting, used by both server and client.
- Move generation into a `useGeneration` hook, built on AI SDK UI hooks or a small reducer instead of 25 `useState` calls.
- Unit tests (Vitest) for the transcript parsers, timestamp snapping, quote verification and banned-pattern filter. These are pure functions that are easy to test.

### Phase 3 — SaaS backbone

- **Supabase Auth** (email magic link + Google), `@supabase/ssr` with the Next.js proxy/middleware.
- **Schema** (with RLS on every table): `profiles`, `voice_profiles` (saved voice samples, tone, audience), `sources` (video/audio, transcript, duration), `generations`, `posts` (per channel, editable, version history), `usage_events`.
- **Quotas & abuse protection:** per-user monthly minutes/generations checked in the database, plus a durable IP rate limit for anonymous trials. This replaces the in-memory map.
- **Stripe, monthly tiers** (decided): Checkout Sessions for subscriptions, Customer Portal for self-serve, webhooks to sync plan status into Supabase. Starting point to validate:

  | Tier | Price/month | Includes |
  |---|---|---|
  | Free | $0 | 3 videos/month, YouTube + paste, 1 voice profile |
  | Creator | ~$12 | 30 videos/month, uploads up to 60 min, 3 voice profiles |
  | Pro | ~$29 | 100 videos/month, uploads up to 3 h, unlimited voice profiles, priority queue |

  Stripe has no monthly fee; it only takes a cut of each payment.
- History moves from `localStorage` to the database, with a one-time import of existing local history on first sign-in.

### Phase 4 — UI redesign: aim for best-in-class

Keep and amplify the "Signal to Print" concept from `DESIGN.md`. Process: shape the direction with `impeccable`, build with shadcn components restyled to the tokens, polish motion with `emil-design-eng`, audit with `web-design-guidelines`, verify with Playwright screenshots at 375/768/1440 px in light and dark.

Screens:

1. **Landing page:** a hero with a live, looping demo where the Source Strip fills with density bars, pins drop on quotes, and posts type out next to it. Below it: proof (real before/after outputs), how it works in 3 steps, pricing, FAQ. Server-rendered, fast, SEO-ready with OG images.
2. **Dashboard / library:** past generations as a list with search and filters by channel and date, plus usage meter.
3. **Workspace (the core screen):** a three-zone layout.
   - Left: the source, with video/audio player, Source Strip timeline and transcript with clickable timecodes.
   - Centre: the streaming editors per channel.
   - Right: realistic platform previews (LinkedIn feed card with the "…see more" fold, X thread with per-post counters), so users see exactly what will publish.

   Clicking any sentence jumps to the second it was spoken.
4. **Voice studio:** save multiple voice profiles from writing samples, and preview the same paragraph in each voice.
5. **Settings & billing:** plan, usage and invoices through the Stripe portal.

Quality bar:
- Dark mode designed alongside light mode, not as an afterthought.
- WCAG AA, visible focus, full keyboard path through the generate → edit → copy flow.
- Respects reduced motion.
- Lighthouse 95+ on the landing page, CLS 0.
- Streaming states that feel alive: text reveals and timeline pins arriving, with no fake progress bars.

### Phase 5 — Video/audio uploads

- Direct-to-Supabase Storage resumable uploads (no file passes through a serverless function).
- Speech-to-text with timestamps through **Groq Whisper (`whisper-large-v3-turbo`, free tier)**. Extract and compress the audio in the browser first so files stay under Groq's free upload limit; split longer recordings into chunks. Runs inside the durable workflow from Phase 1. AssemblyAI or Deepgram are the paid upgrade path later.
- Same pipeline afterwards: timestamps feed the Source Strip, quotes are verified against the real transcript.

### Phase 6 — Launch readiness

- Playwright end-to-end tests for: paste → generate → edit → copy, sign-up → upgrade → quota.
- Output-quality evals: a fixed set of 10 videos scored for banned phrases, character limits, quote verification rate and timestamp accuracy. Run them before every prompt or model change.
- Error tracking, Vercel Analytics, uptime check on `/api/health`.
- Terms, privacy policy, cookie notice, a support email.
- Deploy to Vercel with separate preview/production Supabase projects and Stripe sandboxes.

### Later

Direct publishing and scheduling to LinkedIn/X, team workspaces, a Chrome extension ("generate from this video"), more channels (Threads, Instagram captions, blog post).

## Running on $0

Budget is zero until paying customers arrive. Free limits checked 2026-10-26; recheck before launch, they change.

| Need | Free choice | Free limit | When it runs out |
|---|---|---|---|
| Writing posts | Gemini API free tier (`gemini-3.8-flash`, `gemini-3.5-flash-lite`) | per-minute and per-day request caps | Paid Gemini tier |
| YouTube transcripts | YouTube captions, then Supadata free plan | ~100 transcripts/month on Supadata | Gemini YouTube link fallback |
| YouTube fallback | Gemini reads the public YouTube link itself | 8 hours of video/day, public videos only, preview feature | Ask the user to paste or upload |
| Uploaded audio/video | Groq Whisper free tier | ~8 hours of audio/day, small file size cap | AssemblyAI / Deepgram |
| Database, auth, storage | Supabase free plan | 500 MB database, 1 GB storage; pauses after a week with no activity | Supabase Pro |
| Hosting | Vercel Hobby | personal, **non-commercial** use only | Must move to Vercel Pro (or another host) before charging money |
| Payments | Stripe | no monthly fee, a cut per payment | — |

Two catches to plan for:

- **Vercel Hobby forbids commercial use.** Building and testing there is fine, but the day ScriptMatrix takes its first payment it needs Vercel Pro or a different host. Plan to pay for this from the first subscriptions.
- **Gemini free tier data may be used by Google to improve its products.** Fine for development. Before paying customers' transcripts go through it, switch the API key to the paid tier, and say so in the privacy policy.

Caching (Phase 1, step 3) is what makes the free limits last: each video is transcribed once, ever.

## Decisions

1. ~~Move the app into `C:\code\clip2post-saas`?~~ Done.
2. ~~Product name~~ — ScriptMatrix.
3. ~~Transcript source~~ — $0 chain above (captions → Supadata free → Gemini YouTube link → paste).
4. ~~Speech-to-text~~ — Groq Whisper free tier.
5. ~~Pricing~~ — monthly tiers (Free / Creator / Pro).

## Skills available for this work (`.claude/skills`)

| Phase | Skills |
|---|---|
| 1 Speed | `ai-sdk`, `workflow`, `supabase`, `supabase-postgres-best-practices` |
| 2 Restructure | `vercel-react-best-practices`, `vercel-composition-patterns` |
| 3 SaaS | `supabase`, `supabase-postgres-best-practices`, `stripe-best-practices` |
| 4 UI | `impeccable`, `emil-design-eng`, `shadcn`, `web-design-guidelines`, built-in `frontend-design` |
| 6 Launch | `webapp-testing`, `vercel-cli-with-tokens` |
