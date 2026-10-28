# ScriptMatrix

Turn a YouTube video or transcript into an X thread, LinkedIn post, hooks, clip quotes and a newsletter. Every post cites the second it was said, every quote is checked against the real transcript, and posts stream in as they are written.

Built with Next.js 16 (App Router, Cache Components), React 19, Tailwind 4, the Vercel AI SDK and Gemini.

## Run it

```bash
npm install
cp .env.example .env.local     # add GOOGLE_GENERATIVE_AI_API_KEY (free at aistudio.google.com/apikey)
npm run dev                    # http://localhost:3000
```

No key yet? Set `SCRIPTMATRIX_MOCK=1` in `.env.local` to serve a canned sample and work on the UI without using any quota.

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Unit tests (Vitest) for parsing, timelines, quote verification and fixtures |
| `npm run shots` | Screenshots of the studio (light, dark, mobile) into `.impeccable/review/` |
| `npm run e2e` | Full browser run against the live API: landing form, studio, streamed posts |
| `npm run evals:fetch` | Download the five golden-set talks into `evals/golden/` (git-ignored), once |
| `npm run evals` | Run the golden set through the live generator and score it. `BASE=http://localhost:3100` to point at a server |
| `npm run evals:accept` | Accept the latest eval run as `evals/baseline.json` |
| `npm run evals:compare -- <before.json> <after.json>` | Compare the review issues (invented claims, point of view, miscounted lists, lost acronyms) of two saved runs |
| `npx playwright test` | Browser tests with the AI mocked. Run them against a production build (`BASE=http://localhost:3100`); the dev server compiles on demand and makes parallel runs flaky |

`npm run shots` and `npm run e2e` need `npx playwright install chromium` once, and a dev server on port 3000.

## How a generation works

1. **Source.** `lib/server/source.ts` resolves the transcript, fastest first: in-memory cache, then YouTube captions (two strategies raced), then the optional Supadata API, then Gemini listening to the public video, then the video description. Pasting a link also calls `/api/source` to warm the cache before the user presses the button.
2. **Draft.** `lib/server/generate.ts` streams five sections in parallel (`hooks`, `thread`, `linkedin`, `clips`, `newsletter`). Each section starts on its primary model and, if that is silent for 6 seconds, a second model starts alongside it; the first to produce content wins. Models that fail are moved to the back of the line for 90 seconds.
3. **Verify.** Clip quotes are compared with the transcript (`lib/verification.ts`), timestamps are snapped to real caption times, and stock AI phrasing is flagged in the editor.
4. **Stream.** `/api/generate` sends newline-delimited JSON events (`lib/types.ts`, `StreamEvent`); `hooks/useGeneration.ts` folds them into state.

The system prompt and transcript are identical across the five calls of a request, so Gemini's implicit context caching can speed up sections two to five.

## Project layout

```
app/                 routes: landing (/), studio, privacy, terms, API handlers
components/landing/  marketing page sections
components/studio/   the workspace: source rail, editors, previews
components/          shared: SourceStrip, previews, logo, theme toggle, ui/button
hooks/               useGeneration (stream reducer), usePrefetch
lib/                 shared types, formatting, transcript parsing, verification, storage
lib/server/          transcript sources, prompts, generation, models, cache, rate limit
tests/               Vitest unit tests
scripts/             Playwright capture and end-to-end scripts
PRODUCT.md           what the product is and who it is for
DESIGN.md            the visual system ("Signal to Print")
PLAN.md              roadmap, $0 stack and open decisions
```

## Known limits

- The free Gemini tier is shared capacity and is sometimes slow or overloaded. The hedged requests bound the damage; they cannot remove it.
- The transcript cache and rate limiter are in memory, so on serverless hosts they are per instance. Durable caching and per-user quotas belong in the database (see `PLAN.md`, Phase 3).
- Vercel's Hobby plan is for non-commercial use. Move to a paid plan before charging customers.
