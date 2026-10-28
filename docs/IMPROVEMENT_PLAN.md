# ScriptMatrix improvement plan

Status: **Phase A built, not committed (2026-10-28).** Written from a read of the code at commit `6ffcc0b`.

| Item | State |
|---|---|
| 7 links without https | Built. `normalizeYoutubeInput`, both inputs are plain text, canonical link written back. |
| A0 harness slice | Built. `evals/issues.ts`, `evals/fixtures/voice-talk`, `npm run evals:compare`. One synthetic fixture so far; the live runner records the issue scores. |
| 8 limits, friendly errors, Groq opt-in | Built. Not built: the global daily cap (item 9, Phase B). |
| 1 + 13 whose video | Built. Video chip, Brand kit "Your channel", channel memory from history, speaker field. |
| 4 style and acronyms | Built. Prompts, `angle` field (not stored, no UI), acronym recovery in `lib/terms.ts`. **Not measured live.** |
| 2 + 14 claim check | Built. Deterministic check on the server, flags in every format, summary line, tab counts, "Rewrite from transcript", "Keep it", stricter quote verification. Not built: model-based "Check with AI". |
| 3 consistency | Built. Count versus list, and across formats. |

Verified: typecheck, lint, 185 unit tests, 43 browser tests against a production build. **Not verified:** any live model run, so the new prompts have not been seen to work on a real talk. That costs writer quota; one Treasure run is the next check.
Scope: code, prompts and UI only. Nothing here needs a new account, key, billing, hosting, domain or legal review. Anything that touches a key I do not have is gated by an env check and does nothing without it.

## 0. How to read this

- Every item has: problem, files, change, UI, effort (S/M/L), risk, test.
- Effort: S = under half a day, M = about a day, L = several days.
- File paths are repo-relative. Line numbers are from the current tree and will drift.
- "Verified" means I checked it in the code or against `evals/golden/treasure.txt`. "Not reproduced" means I could not confirm it from the code alone.
- Existing tests run with no API calls. All new tests follow that rule. Live checks use the 20-requests-a-day writer quota (one full run is 5), so I plan few of them.

## 1. Summary of what I found

Your review holds up on most points. Four places where the code or the transcript changes the picture:

| # | Your finding | What the code and transcript show |
|---|---|---|
| 1 | Speaker's story written as the user's own | **Confirmed, and it is instructed.** `lib/server/prompts.ts:33-36` tells the model: "Write as the speaker, in the first person, for every format." The article task (`prompts.ts:199`) repeats it. The tool has no notion of "not my video". The studio also says "You said, at …" in `components/studio/Channels.tsx:136`. The mother story is in the transcript ("I said to her, 'It's October 1 today'"). |
| 2 | "Research shows we vote for politicians with lower voices" is invented | **Partly.** The transcript has both halves: "We vote for politicians with lower voices, it's true" and, later and about a different point, "the research shows that we prefer voices which are rich, smooth, warm". The model **spliced an authority phrase onto a claim it was not attached to.** A check that only asks "are these words in the transcript?" would pass this sentence. The check has to look at what the authority phrase is attached to. The "our brains instinctively" and "speaking from your throat right now" hooks are genuinely not in the talk. |
| 3 | LinkedIn said "seven" and listed six | **Confirmed it is a model error, not a source error.** The talk says "seven deadly sins of speaking". |
| 4 | Acronym lost its casing ("hail" for HAIL) | **The cause is upstream of the prompt.** The captions themselves have `The word is "hail"` in lowercase. A prompt rule "keep acronyms as in the transcript" cannot help here, because the transcript has already lost the casing. This needs a small term-recovery step (item 4). |
| 15 | Landing sections blank while scrolling (scroll-in animations) | **Not reproduced from the code.** There are no scroll-triggered animations. Details in item 15. |
| 17 | `/studio` has no `<main>` | **Half true.** `Studio.tsx:427` renders `<main>` once there are results. The start screen (`StartView.tsx`) and the Suspense fallback (`app/studio/[[...id]]/page.tsx:22`) have none. |
| 10 | `/api/me` four times | **Most likely two requests in production, doubled by React Strict Mode in dev.** Details in item 10. |
| 8 | Generic error on rate limit | **Partly handled already.** `lib/server/errors.ts` has `DAILY_LIMIT_MESSAGE` and `explainFailure`. The gap is different and worse: when the writer quota is gone, the app **silently switches to the lighter model** (`lib/server/models.ts:11-14`) and the user is never told. Only if both models fail do they see the friendly message. And `app/api/refine/route.ts:54-56` does not use `explainFailure` at all. |

Two further problems I found that your list did not mention:

- **`verifyQuote` can mark a partly invented quote "Verified"** (`lib/verification.ts:46-51`). Any quote containing one five-word run found verbatim is accepted. The eval check "verified but not in source" (`evals/score.ts`) calls the same function, so it cannot catch this. Item 5 includes a fix.
- **The browser only holds the first 400 transcript segments** (`lib/server/source.ts:58`). Any claim check that runs in the browser would silently check against part of a long talk. So the check has to run on the server, where the full text is (item 2).

## 2. Phases at a glance

| Phase | Items | Why in this order |
|---|---|---|
| **A: trust and breakage** | A0 (harness skeleton, pulled from item 6), 7, 8, 1 + 13, 4, 2 + 14, 3 | These are the things that make the output wrong or the app fail. Each one needs a before/after measure, so the small harness comes first. |
| **B: remaining quality and GUI** | 5, 6 (full), 11, 12, 9, 19, 17, 16 | Quality and flow improvements. |
| **C: polish** | 15, 10, 18, leftovers | Small, low risk. |

Three deviations from your phase list, all easy to reverse:

1. **I pulled a small slice of item 6 (the harness) to the front of Phase A.** Without it, "did the prompt change help?" is a guess. Item 6 proper (more talks, more checks) stays in Phase B.
2. **Items 13 and 14 ship with items 1 and 2** because they are the screens for those features. A "Whose video is this?" setting with no control, or flags with nowhere to show, would be half a feature.
3. Items 9 and 10 were not in any phase. I put 9 in B and 10 in C.

Recommended order inside Phase A: **7 → A0 → 8 → 1+4 (same file, one change) → 2+14 → 3**.

---

## A0. Harness skeleton (the first slice of item 6)

**Problem.** `evals/score.ts` scores length, banned phrases, number format and quote verification. It cannot see any of the issues in your review. `evals/run.eval.ts` needs a live server and a model key, so it cannot run in unit tests.

**Files.** `evals/score.ts`, `tests/evals-score.test.ts`, new `evals/fixtures/`, new `lib/claims.ts` (shared with item 2), `package.json`.

**Change.**
- Add `evals/fixtures/<case>/{transcript.txt, meta.json, outputs/<label>.json}`. `meta.json` holds the setting (`perspective`), the expected terms (`HAIL`), the expected list counts, and the known-bad sentences.
- Commit **synthetic** mini transcripts, each built to contain one trap: a speaker's personal anecdote, a "seven things" list, an acronym spelled lowercase, a research mention near an unrelated claim. This also avoids committing full copyrighted talk transcripts; `evals/golden` stays git-ignored.
- Seed the recorded outputs by hand from the failures in your review ("bad") and from rewritten versions ("good"). The saved runs in `evals/reports/*.json` (git-ignored) can supply real model text for the Treasure case locally.
- Add `scoreIssues(output, meta)` next to `scoreTalk`. It returns the counts in the table in item 6. It is pure, so tests call it on recorded outputs with no API.
- `npm run evals:compare -- a.json b.json` prints a before/after table.

**UI.** None.

**Effort / risk.** S–M. Low. The risk is a harness that scores its own fixtures well and real output badly; item 6 addresses that with real-talk runs.

**Test.** `tests/evals-score.test.ts`: the "bad" fixtures must score as bad on exactly the issue they were built for, and the "good" ones must score clean.

---

## 7. Links without `https://` are rejected

**Problem (verified).** `components/studio/SourcePanel.tsx:71` uses `type="url"`. The browser's own validation blocks the form submit for `youtu.be/dQw4w9WgXcQ` with its native message. The code behind it is already fine: `extractVideoId` (`lib/transcript.ts:192-199`) matches without a protocol, and `usePrefetch` works on it. The landing hero (`Hero.tsx:56`) uses `noValidate`, so only the studio is affected.

**Files.** `components/studio/SourcePanel.tsx`, `components/landing/Hero.tsx`, `lib/transcript.ts`, `components/studio/Studio.tsx` (`start`), `tests/transcript.test.ts`, `e2e/studio.spec.ts`.

**Change.**
1. Change both inputs to `type="text"` with `inputMode="url"`, `autoCapitalize="off"`, `spellCheck={false}`. The mobile URL keyboard stays.
2. Add `normalizeYoutubeInput(raw)` in `lib/transcript.ts`. It returns `{ videoId, url }` or `null`. It accepts: no protocol, `www.`, `m.`, `music.`, `youtu.be/ID?t=30`, `/shorts/`, `/live/`, `/embed/`, a bare 11-character ID, surrounding whitespace, and a pasted `<link>` with angle brackets. It returns the canonical `https://www.youtube.com/watch?v=ID`.
3. In `Studio.start` and the Hero submit, normalise first. On success write the canonical URL back into the input so the user sees what will be used. `campaign.youtubeUrl` then always stores the canonical form (today it stores whatever was typed).
4. Keep the existing "doesn't look like a YouTube link" message for real failures.

**UI.** No visible change except that the input accepts what people paste. After submit the field shows the cleaned link.

**Effort / risk.** S. Low. Watch for the case where `extractVideoId` accepts a longer URL that merely contains `youtube.com/` in a query string; the unit test table covers it.

**Test.** Unit table of 15+ inputs (valid, protocol-less, mobile, trailing text, playlist links, non-YouTube links, empty). One Playwright test: type `youtu.be/…` with no protocol and press Enter.

---

## 8. Rate limits, friendly errors, provider abstraction

**Problem.** Today (verified in `lib/server/generate.ts`, `models.ts`, `errors.ts`, `app/api/refine/route.ts`):
- Three of the five sections use the writer model (`SECTION_ROLE`: thread, linkedin, newsletter). When it hits the daily cap, each section falls back to the Flash-Lite model **without telling the user**. The result is lower-quality text that looks normal.
- A failed model is marked unhealthy for 90 seconds only (`UNHEALTHY_FOR_MS`). A daily quota does not clear in 90 seconds, so every run re-tries the dead model first and waits on it.
- The friendly message appears only when every model in the chain fails.
- Failure type is guessed by regex on the message text (`errors.ts:12-15`). That is fragile across SDK and API changes.
- `/api/refine` returns "The AI service is busy" for a daily cap.
- `hasApiKey()` only knows Google.

**Files.** `lib/server/errors.ts`, `lib/server/models.ts`, `lib/server/generate.ts`, `app/api/generate/route.ts`, `app/api/refine/route.ts`, `lib/types.ts` (new `notice` event), `hooks/useGeneration.ts`, `components/studio/Studio.tsx`, `components/studio/SourcePanel.tsx`, new `lib/server/providers.ts`, `.env.example`, `tests/errors.test.ts`, `tests/server.test.ts`.

**Change.**
1. **One classifier.** `classifyFailure(err)` returns `{ kind: "daily-quota" | "burst" | "overloaded" | "key" | "timeout" | "other" }`. Use the status code and response headers from the AI SDK's error object first, and keep the message regex as the fallback. (Before writing it I will read the SDK's error type in `node_modules/ai` to confirm the field names.) `explainFailure` and the refine route both use it.
2. **Remember exhaustion.** `markModelExhausted(id)` blocks that model for one hour and then retries, so I do not have to assume when Google resets the quota. `orderByHealth` skips exhausted models.
3. **Never degrade silently.** When a writer-role section is served by the lighter model, emit a new `{ type: "notice", code: "lighter-model", sections: [...] }` event. The UI shows a banner above the tabs: "The main writing model hit its daily limit, so these were written by a lighter model. They may read flatter. Regenerate tomorrow for the full version." The campaign stores `degraded: SectionId[]` so reopening it from history still shows the badge, and "Regenerate" works normally.
4. **Fail fast.** If every model is exhausted, `/api/generate` answers `503 { code: "daily-limit" }` **before** fetching the transcript. The UI keeps the user's link in the box, shows the friendly message, and offers "Look at the sample output while you wait" (the existing `loadSample`).
5. **Refine route** uses the same classifier and messages, and its 429 handling no longer says "busy" for a daily cap.
6. **Provider abstraction.** New `lib/server/providers.ts` defines a small interface: `{ id, available(), model(modelId), options(modelId) }`. `models.ts` builds the chain from providers instead of from two Google model IDs. `fastThinking` (Google-specific options) moves into the Google provider.
   - Groq is **opt-in, not automatic (decided)**: `WRITER_PROVIDER` defaults to `gemini`. Groq writes only when `WRITER_PROVIDER=groq` **and** `GROQ_API_KEY` is set. If `WRITER_PROVIDER=groq` is set without a key, the app logs one warning and uses Gemini. Adding the key for Phase 4 transcription never changes who writes the posts. `.env.example` documents both variables.
   - The Groq model ID comes from `GROQ_WRITER_MODEL`; I will not hard-code one.
   - The Groq package is loaded with a dynamic import only on that path, so the build and the app work without it installed or configured. With no key, behaviour is identical to today (Google chain). With the key, the chain is Groq first, Google as the fallback.
   - Transcription (`source.ts: transcribeWithGemini`) stays Google-only, since it needs video input.
   - `hasApiKey()` becomes `hasAnyWriter()`.

**UI.** Banner for the lighter model; friendly card for the daily limit.

```
┌ The main writing model hit its daily limit ───────────────┐
│ Thread, LinkedIn and Newsletter were written by a lighter │
│ model, so they may read flatter. Try again tomorrow for   │
│ the full version.   [Look at the sample]  [Dismiss]       │
└───────────────────────────────────────────────────────────┘
```

**Effort / risk.** M–L. Medium. Risks: (a) structured output (`Output.object`) may behave differently on a Groq model; I will confirm against one recorded schema before relying on it, and the fallback to Google covers failure; (b) a new dependency, `@ai-sdk/groq`, for the opt-in path only.

**Test.** Unit: classifier table (daily, burst, 503, 401, timeout); chain order with env stubs (no key, key without opt-in, key with opt-in); exhausted-model skipping with an injected clock. Existing mock mode gets a `SCRIPTMATRIX_MOCK_QUOTA=1` switch so Playwright can show the banner and the friendly card without any API call.

---

## 1 + 13. "Whose video is this?"

**Problem (verified).** The prompts always write as the speaker in the first person. For someone else's video that makes the speaker's anecdotes the user's own, which is the worst kind of error for a tool that publishes under the user's name. `StyleChips` has no way to say it is not the user's video.

**Files.** `lib/types.ts` (`GenerateRequest.perspective`, `Campaign.perspective`, `Campaign.speaker`), `lib/server/prompts.ts` (`VoiceSettings`, `buildSystemPrompt`, the article and hooks tasks), `app/api/generate/route.ts` (body schema), `lib/server/generate.ts`, `components/studio/StyleChips.tsx`, `components/studio/Studio.tsx`, `components/studio/RestyleSheet.tsx`, `components/studio/Channels.tsx` (the "You said" line), `components/studio/BrandSheet.tsx`, `lib/storage.ts` (`Prefs`), `hooks/useGeneration.ts` (`load()` builds the re-run request), `lib/mock-fixtures.ts`, `tests/prompts.test.ts`.

**Change.**
1. **Setting.** `perspective: "own" | "other"`, plus an optional `speaker` name.
2. **Prompts.** Replace the WHOSE VOICE block with two variants:
   - *own*: today's text.
   - *other*: "The speaker is **{name}**. The reader of your posts is sharing {name}'s talk. Write attributed commentary: 'Julian Treasure says…', 'His point:…'. Never write the speaker's experiences, family, clients, company or results in the first person. Do not invent a personal experience or opinion for the person posting. A short framing line is fine ('worth ten minutes'), a claimed anecdote is not. Quote the speaker only with the exact words from the transcript." Same change in the article task ("in the first person as the speaker") and the hooks "Story" and "Mistake" angles, which today invite first-person stories.
   - If the name is unknown, the prompt says "the speaker" rather than guessing one.
3. **Speaker name.** The channel is often not the speaker ("TED"). Order of preference: a name typed by the user; else the model is told to take the name from the title or from how the speaker is introduced in the transcript; else "the speaker". A small optional field "Speaker" appears when the choice is "Someone else's".
4. **Default (decided).** Mistakes are not symmetric: writing someone else's story as the user's own is a real harm; writing the user's own talk as commentary is only a little stiff. Order of precedence:
   1. **Remembered choice for this channel.** If the user has made a choice for this channel before, use it. It is read from saved history: the most recent campaign with the same `videoAuthor` supplies its `perspective`. Switching to "Mine" once therefore sticks for that channel.
   2. **Brand kit match.** "Mine" if the channel name matches a new Brand kit field "My channel or name" (or the existing `displayName`), compared case-insensitively after trimming.
   3. ~~**Pasted transcript with no channel:** "Mine".~~ **Wrong, and removed in A13.** You decided the default is "Someone else's" unless the channel matches the Brand kit. I carried a "pasted means mine" rule over from the first draft of this plan and built it (`lib/perspective.ts:45`). A pasted transcript has no channel, so it can only be "Mine" through a remembered choice or by the person picking it.
   4. Otherwise **"Someone else's"**, shown as "Auto" next to the control with one click to flip it.
   - The choice is saved on the campaign. History holds 30 items (`storage.ts` `HISTORY_LIMIT`) and is cleared by "Clear history", so a remembered channel choice is forgotten with it. If you want it to outlast history, the alternative is a small channel→choice map in prefs; I would add that only if you ask.
5. **Studio text.** "You said, at 4:12" becomes "{speaker} said, at 4:12" (or "The video says" when unknown) in "other" mode.
6. Changing the choice after a run offers Restyle (the existing sheet and path).

**UI (item 13).** One more chip in the options row, same `Chip` component and token styling.

```
 Tone [Direct & High-Signal ▾]  For [Auto: General ▾]  Voice [Not set ▾]  Video [Someone else's ▾]
                                                                         ┌─────────────────────┐
                                                                         │ ◉ Someone else's    │
                                                                         │   Posts say "Julian │
                                                                         │   Treasure says…"   │
                                                                         │ ○ My own video      │
                                                                         │   First person      │
                                                                         │ Speaker: [________] │
                                                                         └─────────────────────┘
```

**Effort / risk.** M. Medium. A prompt-only fix leaks sometimes, so detection backs it up (see the POV check in item 6: first-person sentences in "other" mode that overlap a first-person sentence in the transcript are flagged, using the item 2 machinery). Auto-default can be wrong for a creator who has not set their name; that is why it shows "Auto" and flips in one click.

**Test.** Unit: prompt text contains the right block for each setting and no first-person instruction in "other" mode; default inference table. Recorded-output eval: the Treasure "bad" output scores a POV leak, the "good" one does not. Playwright (mock AI): chip changes the request body. Live: one run of the Treasure talk after the change (5 requests).

---

## 4. Writing style per format

**Problem (verified in `prompts.ts:174-220`).** The tasks describe length and structure but not an angle or a point of view on the material. LinkedIn is told to "state situation, turn, what changed, lesson", which produces a list of definitions for list-shaped talks. The newsletter is told to "address the reader as 'you'" and to include "one thing to try", which produces imperative essays. Acronym casing is lost for two reasons: the prompt says nothing about it, and the captions already lowercased it.

**Files.** `lib/server/prompts.ts`, new `lib/terms.ts`, `lib/server/generate.ts`, `lib/types.ts` (schemas), `tests/prompts.test.ts`.

**Change.**
1. **One angle per post.** Add a required `angle` field (one sentence: "the one argument this post makes") to the thread, LinkedIn and newsletter schemas, written before the body. The model commits to a point first, which is the cheapest fix for lists of definitions. The angle is stored with the section for the harness to read, and gets no UI.
2. **LinkedIn.** "Pick the one idea from the talk you would defend in an argument. Open with that opinion or a result, not with a definition. One line per beat, many one-line paragraphs, a blank line between. Never define a term in the form 'X: it means…'. End with the takeaway as a stance." Keep the existing 1,100–1,700 character and 350-per-paragraph limits.
3. **Newsletter.** "Subject line names the specific thing a reader gets (a number, a name, or a tension), not a topic. Open with one or two sentences in the writer's own voice about why this talk stuck with them. No 'you must/should'; offer one suggestion framed as an experiment ('Try it once this week')." In "other" mode the intro is about what the talk argues, not a claimed personal story (this ties to item 1).
4. **Proper nouns and acronyms.** Two layers:
   - Prompt: "Keep names, brands and acronyms exactly as they appear in the transcript."
   - Term recovery (`lib/terms.ts`, deterministic): captions often lowercase an acronym that the speaker spells out. Detect (a) a quoted token followed by "which stands for / stands for / spells / spell the word" and the expansion's initials matching it (`"hail"` → honesty, authenticity, integrity, love → `HAIL`), and (b) tokens that appear in capitals anywhere in the transcript. Output a glossary `{ hail: "HAIL" }`. The glossary is added to the shared source block (so it stays in the cached prefix) as "TERMS: write these exactly as shown", and applied to the finished text in `toPayload` as a case-restoring pass, whole words only. Fallback if the pattern is not found: nothing changes.
5. **Skimmability metrics** (for the harness, item 6): average LinkedIn line length, share of lines that look like a definition (`^Term: …` / `Term is …`), count of "you must / you should / you need to" in the newsletter.

**UI.** None.

**Effort / risk.** M. Medium. Prompt changes can fix one format and hurt another, and the three-section prompts share a cache prefix, so I will only change the task text, not the system prompt prefix, beyond the item 1 block. The term-recovery rule has low recall by design: it only fires on explicit patterns, and a false match is guarded by the initials check.

**Test.** Unit: term-recovery table, including the Treasure "hail" case; prompt snapshot tests. Recorded-output harness for the style metrics. One live Treasure run compared with the saved baseline from `evals/reports`.

---

## 2 + 14. Claim check across every format

**Problem.** Verification covers clip quotes only (`lib/verification.ts`, `generate.ts` `clips` case). Nothing checks the thread, LinkedIn, newsletter, hooks, article or captions. The prompt asks the model to stay grounded (`prompts.ts:28-31`) and that is all.

**Files.** New `lib/claims.ts`, `lib/server/generate.ts`, `lib/server/prompts.ts`, new `app/api/check-claims/route.ts`, `app/api/refine/route.ts` and its `refinePrompt`, `lib/types.ts`, `hooks/useGeneration.ts`, `components/studio/EditableBlock.tsx`, `components/studio/Channels.tsx`, `components/studio/ExtraPanels.tsx`, `components/studio/ChannelTabs.tsx`, `components/studio/Studio.tsx`, `lib/verification.ts`, `tests/claims.test.ts`.

**Design: prevent, detect cheaply, adjudicate on demand.**

1. **Prevent (prompt).** Add an ATTRIBUTION block to the system prompt: no outside facts, studies, statistics, named experts or "research shows" unless the transcript says it **about that same point**; do not describe the reader's body or state ("you are probably speaking from your throat right now"); no "our brains / we all" generalisations the speaker did not make; hooks follow the same rules as posts.
2. **Detect (deterministic, free, runs on the server with the full text).** `checkClaims(text, corpus)` splits a post into sentences and flags a sentence when any rule fires:
   - *Unsupported number*: a numeral or number word, percent or currency not present in the transcript (reuses the number tokenising in `normalize.ts`).
   - *Authority phrase without support*: "research shows", "studies", "according to", "scientists", "experts say", "proven", "data shows". **The check is about proximity, not presence.** The authority phrase must appear in the transcript within a window (about 400 characters) of the sentence's main content words. The politicians sentence fails because "research shows" is in the talk but 3,000+ characters away from "politicians".
   - *Low support*: fraction of a sentence's content words that appear anywhere in a sliding window of the transcript is below a threshold (a sentence-level version of the `verifyQuote` overlap).
   - *Unseen proper noun*: a capitalised name not in the transcript or the title.
   - *Claim about the reader*: second-person statements of present state or ability ("you are probably", "you're doing it wrong right now").
   - *Sweeping generalisation*: "our brains", "everyone", "nobody", "always", "never" combined with low support.
   Results are `ClaimFlag { section, index?, sentence, reason, severity }`. The server emits them in a new `claims` stream event after each section completes (cheap, synchronous), and the campaign stores them.
   Flags are matched to text by the **sentence string**, not by character offset, so edits do not shift them; the UI drops a flag when its sentence is no longer in the text.
3. **Adjudicate and fix on demand (model, one request).** `/api/check-claims` takes a section's flagged sentences, picks the best-matching transcript passages itself (so it needs the cached source, same as restyle), and asks the fast model for a verdict: supported / embellished / unsupported, with the closest supporting words. `/api/refine` gets a new `kind: "ground"`: "Rewrite only the listed sentences using only these transcript passages. If nothing supports a sentence, remove it. Keep everything else byte for byte." This keeps the one-click "Rewrite from transcript" to a single request.
4. **Stronger quote verification** (`verifyQuote`). Drop the "any five-word run counts as Verified" rule. Verified requires about 90% of the quote's words in one near-contiguous transcript window; the current five-word and overlap rules stay as the "Paraphrased" tiers. This also fixes the eval's circular check (`verifiedButNotInSource`), and I will add an independent implementation in the eval so it is not testing itself.
5. **Honest limits.** If the source is no longer cached (work reopened from history), automatic flags from the original run are still shown, but "Check with AI" and "Rewrite from transcript" are disabled with the same message restyle already uses. I will not check against a partial transcript and call it a check.

**UI (item 14).** Reuse the existing warning strip at the bottom of `EditableBlock` (the amber "Sounds machine-made … Rewrite it" bar). It gains one row per flagged sentence. No new visual language.

```
┌ Post 6/8 ─────────────────────────────────────────────────┐
│ Research shows we vote for politicians with lower voices. │
│ A deeper voice signals authority.                         │
├───────────────────────────────────────────────────────────┤
│ ⚠ Not said in the talk: “Research shows we vote for       │
│   politicians with lower voices.” The speaker did not     │
│   cite research for this.                                 │
│   [Rewrite from transcript]  [Keep it]                    │
└───────────────────────────────────────────────────────────┘
```

At the top of the results, one summary line and a count dot on each tab that has flags:

```
 ⚠ 2 lines need a look — Thread 1, Hooks 1        [Review]
 [X thread •1] [LinkedIn] [Clips] [Hooks •1] [Newsletter] [Week]
```

"Keep it" stores a per-sentence dismissal in the campaign so the count goes down and stays down. The same strip, banner and dismissal work in the article and captions panels (`ExtraPanels.tsx`).

**Effort / risk.** L. Medium–high. The main risk is false positives, which teach users to ignore the flags. Mitigations: severity levels (only "unsupported number" and "authority without support" are shown by default as ⚠; "low support" is shown as a quieter note); per-sentence "Keep it"; and tuning the thresholds on recorded outputs before shipping. The deterministic layer will miss subtle embellishment; I will say so in the UI copy ("checked for numbers, sources and names") rather than promise full fact-checking.

**Test.** Unit tests per rule with positive and negative cases, using the real politicians sentence against the real Treasure passage. Recorded-output harness: precision and recall over the labelled sentences in the fixtures (target: catches the three known examples, flags under about 1 in 10 good sentences). Playwright (mock AI) covers the summary count, tab dots, Keep it, and the rewrite path.

---

## 3. Consistency inside and across formats

**Problem (verified).** Nothing compares formats with each other or a promised count with its list. Counts such as "seven deadly sins" are in the source, so the model has a fact to be wrong about.

**Files.** New `lib/consistency.ts`, `lib/server/generate.ts` (run after all sections finish), `lib/server/prompts.ts`, `components/studio/EditableBlock.tsx`, `tests/consistency.test.ts`.

**Change.**
1. **Count vs list, per post.** Find a stated count ("seven deadly sins", "6 exercises", "three things" — number word or digit plus a noun) and count the list items in the same text (numbered or bulleted lines; `First, / Second,` runs; a "sin 1 / sin 2" pattern). Flag when both are found and differ. If no list is detectable, say nothing.
2. **Across formats.** Collect (count, noun) pairs from every format and the transcript. Flag a pair whose count differs between two formats, or from the transcript. The Treasure case: LinkedIn "seven … sins" with six listed, newsletter with seven.
3. **Prompt prevention.** When a task has a counted list, say: "If you state a number of items, list exactly that many. If you cannot fit them all, do not state the number."
4. The fix action reuses the strip from item 2: **"Fix the list"** calls refine with "List all N items from the talk: {the items the transcript names}". Only offered when the source is cached.

**UI.** Same strip and same count in the summary line, with the reason text "Says seven, lists six".

**Effort / risk.** M. Medium. List detection is heuristic and prose lists will be missed (acceptable; that is a miss, not a false alarm). Cross-format flags only appear when both counts were found with the same noun, which keeps false alarms down.

**Test.** Unit tests with the LinkedIn six/seven case, an exact match, a prose list (expected: no flag), and a different noun with the same number (expected: no flag).

---

## 5. Better clip selection

**Problem (verified).** The task (`prompts.ts:194-197`) is "Pick the 4 strongest standalone moments". The clips section also runs on the **fast** model (`SECTION_ROLE.clips = "fast"`), and the model picks the first lines that sound like a headline, which are usually setup lines.

**Files.** `lib/server/prompts.ts` (clips schema and task), `lib/server/generate.ts` (`toPayload` clips case), new `lib/clip-score.ts`, `lib/types.ts` (`ClipMoment.score`), `components/studio/Channels.tsx` (`ClipsPanel`), `lib/format.ts` (SRT and Markdown exports), `lib/verification.ts`, `tests/clip-score.test.ts`.

**Change.**
1. **Over-generate, then choose in code.** Ask for 8 candidates, each with three 1–5 self-ratings (`selfContained`, `surprising`, `quotable`). Fast-model quota is not the writer quota, so one bigger fast request is acceptable; I have not confirmed the fast model's daily limit and will measure it.
2. **Deterministic penalties** in `scoreClip`:
   - Opens with a setup phrase: "I'm going to", "let me", "today I", "in this video", "next", "now we", "so,", "we're going to show".
   - Starts with an unresolved pronoun ("This is why…", "That's…") — it will not stand alone.
   - Starts in the first 5% of the video (the intro) or ends in the last 3%.
   - Fewer than 8 or more than 45 words.
   - Not `Verified` by the stricter check in item 2.
   - Within 45 seconds of a clip already chosen.
3. **Select** the top 4 by `selfRatings + bonuses − penalties` and keep them in time order.
4. **Show a simple score** as "Clip strength 78", with a tooltip: self-contained / surprising / quotable, and any penalty that applied. It is labelled an estimate, since half of it is the model's own rating.

**UI.** A small badge on each clip card next to the existing verification badge.

```
 ▸ Said at 2:41   “Your voice is the instrument we all play”      Clip strength 82   [Verified]  [Image] [Copy]
```

**Effort / risk.** M. Medium. A transcript with no timestamps cannot use the intro/outro penalties; those rules are skipped. The model's self-ratings are biased high; the deterministic penalties are what make the score useful, and I will check the ordering against the Treasure and Jobs talks by eye before calling it done.

**Test.** Unit tests for each penalty and the selection rules. Recorded-output harness: share of selected clips that are setup lines, before and after, on the fixtures.

---

## 6. Evaluation harness (full)

**Builds on A0.** Extends the same files; no separate system.

**Change.**
- Grow the fixtures to 5 cases: the 4 synthetic trap transcripts from A0 plus one real-talk case (Treasure, loaded from the git-ignored `evals/golden` when present, skipped otherwise).
- `scoreIssues` returns one number per issue, so a prompt change shows up as a table:

| Metric | Item | Direction |
|---|---|---|
| `povLeaks` (first-person sentences in "other" mode that mirror a transcript anecdote) | 1 | 0 |
| `unsupportedClaims`, `authorityWithoutSupport`, `readerClaims` | 2 | 0 |
| `listMismatches`, `crossFormatMismatches` | 3 | 0 |
| `acronymCaseLost` (expected terms not found in expected case) | 4 | 0 |
| `linkedinDefinitionShare`, `linkedinAvgLineChars`, `newsletterImperatives`, `newsletterSubjectSpecific` | 4 | lower, lower, 0, true |
| `clipSetupShare`, `clipUnverified` | 5 | 0, 0 |
| `claimCheckPrecision`, `claimCheckRecall` (against labelled sentences) | 2 | higher |
| Existing: banned phrases, number format, length targets | — | unchanged |

- **Voice-match checks** for item 19 (deterministic): sentence-length ratio, emoji rate and line-break density against the saved sample.
- `npm run evals:compare -- before.json after.json` prints the table with green/red deltas. Tests do the same on recorded outputs with no API call.
- **Live runs stay rare.** One full run costs 5 of the 20 daily writer requests. Plan: after each prompt change, run one real talk live and compare with its saved baseline; accept a new baseline only with `evals:accept` as today.

**Effort / risk.** M. Low–medium. The risk is overfitting prompts to five fixtures; the real-talk case and your manual review remain the check.

**Test.** `tests/evals-score.test.ts` and `tests/claims.test.ts` already cover the pure parts.

---

## 11. Example talk cards should start generation

**Problem (verified).** `Studio.tsx:400-403` — `onPreset` only calls `setUrl`. `StartView.tsx:84` makes the card look like a one-click start.

**Files.** `components/studio/Studio.tsx`, `components/studio/StartView.tsx`.

**Change.** Clicking a card sets the URL and calls `start()` through the existing ref pattern (`startRef`) so it runs with the latest state, the same way the landing page's `go=1` does. Cards show a pressed/loading state and the whole row is disabled while running. A card is the one place a click already carries clear intent, so I do not add a confirm step. To avoid burning free-tier quota by accident, the card copy says "Writes your posts from this talk (about 5 AI requests)" — wording to confirm.

**UI.** Card gets a short line, "Click to write posts from this talk", and shows "Starting…" after the click.

**Effort / risk.** S. Low. `start()` reads `url` from state; I will pass the URL as an argument so it does not depend on a render having happened.

**Test.** Playwright (mock AI): click a card, assert a request is sent with that video's URL and the results view appears.

---

## 12. Suggest tone and audience from the video

**Problem (verified).** `lib/storage.ts:128` defaults the audience to "Founders, Builders & Operators". `AUDIENCES` (`lib/types.ts:11-16`) has four options and none fits a talk on public speaking; the server also falls back to `AUDIENCES[0]` for anything unrecognised (`route.ts:91`).

**Files.** `lib/types.ts`, new `lib/suggest-style.ts`, `app/api/source/route.ts`, `hooks/usePrefetch.ts`, `lib/storage.ts`, `components/studio/StyleChips.tsx`, `components/studio/Studio.tsx`, `app/api/generate/route.ts`, `lib/style-labels.ts`.

**Change.**
1. Add a fifth audience, **"General audience"**, and make it the fallback when nothing matches (instead of the founders option).
2. `suggestStyle({ title, author, excerpt })` is a deterministic keyword scorer: engineering words → Software Engineers & Designers; growth/marketing/audience words → Growth & Marketing; startup/founder/revenue words → Founders; student/learn/career → Students & Creators; no clear win → General audience. Tone is suggested the same way (technical words → Technical Architecture Breakdown; "my story / I learned" → Founder Field Notes; otherwise the current default). No model call, so no quota cost.
3. `/api/source` already returns title and author; add the first ~1,500 characters of the transcript as an `excerpt`.
4. `prefs.audience` becomes `"auto"` by default. At submit time `"auto"` resolves to the suggestion; the chip reads "For: Auto · General audience" and opens the same menu with an extra "Auto" option on top. A user's explicit pick is saved and always wins.

**UI.**

```
 For [Auto · General audience ▾]      (menu: ◉ Auto  ○ Founders…  ○ Software…  ○ Growth…  ○ Students…  ○ General audience)
```

**Effort / risk.** M. Low–medium. A keyword scorer is crude, so it is shown as "Auto" and one click changes it; an existing saved explicit pick is preserved on upgrade.

**Test.** Unit table of titles → suggestions (including "How to speak so that people want to listen" → General audience). Playwright: chip shows Auto after a prefetch, and an explicit pick is not overwritten.

---

## 9. "3 videos a month" cannot be enforced

**Problem (verified).** `lib/plans.ts:25` and the Free card promise 3 videos a month. Without Supabase, `/api/generate` has no usage check at all: `account?.configured` is false, so only the 12-per-minute IP limiter applies (`route.ts:46`, `route.ts:101`). Also the card says "One saved voice" while `storage.ts:105` allows ten. Separately, the Gemini daily quota is shared by every visitor, so heavy use by a few people stops everyone.

**Decided:** keep "3 videos a month" as the per-browser free limit, and add a **global daily cap** sized to the writer's real quota.

**Files.** `lib/plans.ts`, `components/landing/Pricing.tsx`, new `lib/usage-local.ts`, new `lib/server/daily-cap.ts`, `app/api/generate/route.ts`, `app/api/me/route.ts` (reports cap state), `hooks/useGeneration.ts`, `components/studio/SourcePanel.tsx`, `components/studio/Studio.tsx`, `components/landing/Faq.tsx`, `.env.example`.

**Global daily cap (decided).**
- Config: `GLOBAL_DAILY_RUN_CAP`, default `4` full runs a day. `0` or `off` switches it off. It is read per request, so raising it is an env change and a restart, no code. The cap is meant to be raised or removed when the writer moves to Groq or paid Gemini; when `WRITER_PROVIDER=groq` is active I would default it to off (your call, see questions).
- It counts **full runs** (five sections) once the source resolves, the same moment account usage is counted. Section regenerates, refines and extras do not count against the cap, but they do use the quota (see the note below).
- Window: resets at a configured time (`DAILY_RESET_TZ`, default `America/Los_Angeles`, midnight). **I have not confirmed when Google resets the free-tier quota**; I will check the current Gemini rate-limit docs before choosing the default, and the value stays configurable.
- At the cap, `/api/generate` answers `503 { code: "beta-full", resetAt: <ISO time> }` **before** fetching the transcript. The studio shows: "Today's free beta spots are used up. Try again after the daily reset at 9:00 AM your time." The time is formatted in the browser with `Intl.DateTimeFormat` from the ISO `resetAt`, so it is in the user's own timezone. The link stays in the input, and the sample output is offered.
- **Where the count lives.** The app has no shared store without Supabase, and the existing in-memory limiter (`ratelimit.ts`) is per server instance on serverless hosts. So: with Supabase configured, the count is a small table row per day (counted in the same migration style as `recordGeneration`); without it, the count is in memory, which is exact on one long-running server (local, a single VM) and approximate on serverless. The code comment and this plan say so; the item 8 exhausted-model handling is the backstop when the count is wrong.
- **Quota headroom.** By my reading of `SECTION_ROLE`, one full run is 3 writer requests (thread, LinkedIn, newsletter) plus 2 fast ones, so 4 runs use about 12 of your 20 writer requests and leave about 8 for refines, regenerates and the new claim-fix actions. Your note counted 5 per run; if that is the writer count, 4 runs uses all 20 and nothing is left for refine. I will measure one real run's request count before settling the default.

**Change.**
1. **Honest interim copy.** Free card: "3 videos a month on this browser. Accounts are coming; until then the limit follows your browser." Same on the FAQ. Add a small **"Beta"** tag and one line to the Free card: "Free beta: daily availability is limited, and resets once a day." Remove "One saved voice" or make the code match; I suggest matching the text to the code ("Saved voices on this browser").
2. **Simple per-browser limit.** A counter in `localStorage` keyed by month, incremented when a full run's source resolves (the same moment `recordGeneration` counts for accounts), not on section regenerates. At the limit the studio shows a friendly message, with the sample output and the pricing section as the next steps. It is easy to bypass, and I say so in the code comment; its job is honest expectation-setting and light protection of the shared quota, not security.
3. **Server cookie as a second signal.** `/api/generate` also reads and writes a plain cookie counter, so a stale tab or a cleared `localStorage` does not reset the count by itself. Same bypassability; no secret needed.
4. **When Supabase is live** (`account.accountsEnabled`): both browser counters are bypassed; the existing `monthlyUsage`/`planLimit` check in `account.ts` is the only limit, and the guest allowance (`GUEST_RUNS_PER_DAY = 2`) stays. The interim copy is replaced by plan copy from `plans.ts` with one switch on `accountsEnabled`.

**UI.** A small "2 of 3 free videos left this month" line under the input; a friendly full-width message at either limit (the monthly one, and the daily "beta spots used up" one with the local reset time). The Free pricing card gets the Beta tag:

```
┌ Free  [Beta] ─────────────────────────────┐
│ Try it on a few videos.                   │
│ $0 / month                                │
│ ✓ 3 videos a month on this browser        │
│ ✓ …                                       │
│ Free beta: daily availability is limited. │
└───────────────────────────────────────────┘
```

**Effort / risk.** M. Low. Risk: users who clear their browser data get extra runs. Acceptable and stated. Tied to an open question about whether the right unit is "per month" or "per day", given the shared daily quota.

**Test.** Unit tests for the monthly counter (month rollover, section regenerate not counted) and for the daily cap (default 4, `off`, raised value, reset boundary with an injected clock and timezone). Playwright (mock AI, cap set to 1 via env): the second run shows the beta-full message with a reset time, and the monthly limit message appears on the fourth.

---

## 19. Make voice setup prominent after the first run

**Problem (verified).** The Voice chip reads "Not set" (`StyleChips.tsx:142`) and the editor needs a click, a popover and one pasted sample. The voice field holds 2,000 characters (`StyleChips.tsx:12`, server limit 2,500 in `route.ts:33`), which is about one LinkedIn post, not three. Voice is where users compare tools, and it is hidden.

**Files.** `components/studio/Studio.tsx`, new `components/studio/VoiceNudge.tsx`, `components/studio/StyleChips.tsx`, `lib/storage.ts` (nudge dismissal), `app/api/generate/route.ts` and `app/api/refine/route.ts` (sample length), `lib/server/prompts.ts`, `hooks/useGeneration.ts`.

**Change.**
1. **Nudge card** above the results on a finished run when no voice is saved:

```
┌ Make this sound like you ─────────────────────────────────┐
│ Paste 3 of your own posts. We match your sentence length, │
│ openings and rhythm.                                      │
│ ┌───────────────────────────────────────────────────────┐ │
│ │ Post 1…  (separate posts with a line of ---)          │ │
│ └───────────────────────────────────────────────────────┘ │
│  [Rewrite in my voice]  [Not now]        0 / 6,000 chars  │
└───────────────────────────────────────────────────────────┘
```

2. **"Rewrite in my voice"** saves the voice (existing `upsertVoice`) and rewrites **thread and LinkedIn only** (2 requests) instead of a full restyle (5 requests), with "Rewrite everything" as a second choice. Quota is the constraint here.
3. Raise the sample limit to about 6,000 characters and handle several posts split on `---`. The prompt block already says "match sentence length, cadence and word choice"; add "and how posts open and close".
4. The chip text changes from "Not set" to **"Add your voice"** while empty.
5. "Not now" is remembered (a pref), and the nudge is not shown on every run.

**Effort / risk.** M. Medium. A longer sample is more input tokens on every call; the shared cached prefix softens that. Voice matching quality is hard to judge, so the deterministic voice-match checks in item 6 give a before/after number.

**Test.** Playwright (mock AI): nudge appears after a run with no voice, saves the voice, hides after. Unit: multi-post splitting and the length cap.

---

## 17. `<main>` landmark and an accessibility pass

**Problem (verified).** `<main>` exists only in the results view (`Studio.tsx:427`). `StartView.tsx` and the Suspense fallback have no landmark. I have not run a full audit. `globals.css:149` defines a global `:focus-visible`; I have not checked it against both themes.

**Files.** `components/studio/StartView.tsx`, `components/studio/Studio.tsx`, `app/studio/[[...id]]/page.tsx`, `app/globals.css`, `components/landing/SiteChrome.tsx` (skip link), plus whatever the audit finds.

**Change.**
1. Put one `<main id="main">` around the studio content in both states and give the fallback a `<main>` too. Add a "Skip to content" link as the first focusable element on the landing and studio pages.
2. **Audit with a script, not by eye:** add `@axe-core/playwright` as a dev dependency (an npm package, no account) and a Playwright test that runs it on the landing page and on the studio start and results views, in dark and light, and fails on serious or critical issues.
3. Manual checklist: keyboard-only walk through the start, generate, edit, refine and share flow; visible focus on every control (the source strip slider and the pins in particular); label for every input (the voice, name and URL fields have them; the refine inputs use `aria-label`); and contrast of `text-muted` on `bg-sage` / `bg-paper` in both themes computed from the tokens, not guessed.
4. The `aria-live` region in `Studio.tsx:386` announces stage changes; check that the new banners and flags use `role="status"` or `role="alert"` consistently.

**UI.** No new screens; fixes to tokens only if contrast fails, kept inside the existing palette.

**Effort / risk.** M. Low. Token changes touch every screen, so I will list them before applying.

**Test.** The axe tests above, run in both themes.

---

## 16. Mobile navigation

**Problem (verified).** `SiteChrome.tsx:19` — the nav is `hidden … md:flex`, with no replacement below `md`.

**Files.** `components/landing/SiteChrome.tsx`, new `components/landing/MobileNav.tsx` (client component), `components/ui/sheet.tsx` (reuse).

**Change.** A menu button, shown only below `md`, that opens the existing `Sheet` (base-ui dialog, so focus trapping, Escape and focus return come for free) from the right with the same four links plus "Open studio". It closes on link click. `SiteHeader` stays a server component; only the button is client code.

**UI.**

```
 [Logo]                      [☾] [Open studio] [☰]
                                         ┌──────────────┐
                                         │ How it works │
                                         │ Sample       │
                                         │ Pricing      │
                                         │ FAQ          │
                                         └──────────────┘
```

On the studio header, the hidden "Pricing" link is the only thing dropped on small screens; I will leave that as is and note it.

**Effort / risk.** S. Low. Check the anchor links still scroll when the sheet closes (the sheet's scroll lock releases after the click).

**Test.** Playwright at a 390px viewport: open, pick "Pricing", the sheet closes and the section is in view; Escape closes it; focus returns to the button.

---

## 15. Landing sections look blank while scrolling

**Problem (not reproduced from code).** I searched for scroll-triggered reveals and found none: no `IntersectionObserver`, no scroll-driven animation timeline, no opacity-0 starting classes outside the two animation classes. The "The result" heading (`Showcase.tsx:26-27`) has no animation class at all. What does exist:
- `.rise` and `.settle` (`globals.css:322-330`) start at `opacity: 0` and use `animation-fill-mode: both`. They run **on mount**, not on scroll. The hero's last items wait `5 × 90 ms + 700 ms ≈ 1.15 s`. The Showcase tab content uses `key={active}` + `.settle`, so switching tabs remounts and fades in the cards.
- Prefers-reduced-motion is already handled (`globals.css:399-421`).
- The showcase section stacks a 48px-blur aurora layer (`globals.css:263-284`) and a `backdrop-blur` tab bar. Large blurred layers can paint late during fast scrolling on weaker GPUs, which looks like a blank area for a moment. That is a plausible cause, but a guess.

**Files.** `app/globals.css`, `components/landing/Showcase.tsx`, `components/landing/Hero.tsx`.

**Change (after reproducing).** First reproduce with a Playwright trace while scrolling the page at a throttled CPU, and record whether the heading's computed opacity ever drops below 1. Then apply whichever applies:
- Make content visible by default: switch `.rise`/`.settle` to `animation-fill-mode: backwards`, so the end state is the normal state and a skipped or delayed animation never leaves text invisible.
- Shorten: hero 700 → 400 ms, `settle` 420 → 220 ms, stagger step 90 → 50 ms.
- If the blur layers are the cause: drop the blur radius, or move the aurora to a pre-rendered radial gradient with no `filter`, and remove `backdrop-blur` on the sticky tab bar.
- Keep the reduced-motion block.

**UI.** Visually the same, only snappier.

**Effort / risk.** S. Low. Because I could not reproduce it, I will report what I find before changing anything. If you can tell me the browser, device and scroll speed, that narrows it quickly.

**Test.** Playwright: assert computed opacity of headings is 1 at several points during a scroll; reduced-motion emulation shows no animation.

---

## 10. `/api/me` requested four times on the landing page

**Problem (likely cause identified, not yet measured).** `useAccount()` (`hooks/useAccount.ts`) fetches on mount with no sharing. On the landing page it is called from `PlanCta` (`components/landing/PlanCta.tsx:13`), and `Pricing` renders two paid plans, so **two** requests. `next dev` runs React Strict Mode, which mounts effects twice, giving **four**. In a production build I expect two. `Studio.tsx:78` also calls it, once per studio mount.

**Files.** `hooks/useAccount.ts`, `components/landing/PlanCta.tsx`, `components/landing/Pricing.tsx`, `components/studio/Studio.tsx`.

**Change.** Make `useAccount` read from one shared module-level promise (cache the first in-flight request and its result for the page's lifetime; `useSyncExternalStore` over it, matching how the rest of the app reads shared state). This also removes the duplicate under Strict Mode, since both mounts share the one promise. Add a small `refreshAccount()` for after sign-in or checkout.

**UI.** None. Cards currently show "Opens soon" until the answer arrives; keep that, with no layout shift.

**Effort / risk.** S. Low.

**Test.** Playwright: count `/api/me` requests on the landing page in the production build (expect 1). Unit test for the shared promise. I will confirm the dev-versus-production count first, so the fix targets what actually happens.

---

## 18. Pricing: place $12 against the $39 tools

**Problem.** The pricing section has no comparison. It also says paid plans "are not open yet" and "prices are launch estimates" (`Pricing.tsx:15-18`), which sits oddly next to a value claim.

**Files.** `components/landing/Pricing.tsx`.

**Change.** One line under the heading, **no competitor named**. Three options, safest first:
1. "Creator is $12 a month, built for people who post weekly, not for agencies." — no comparison claim at all. *Recommended.*
2. "Creator is $12 a month. Many creator writing tools start closer to $39." — a general comparison; it should be re-checked against current prices before launch, because it can go stale. The repo's own notes (`NEXT_PLAN.md`) record one competitor's range as about $8 to $39, so "$39" is the top of a range, not the typical price, and I would not put it in as a typical price.
3. A "$39" figure with a named competitor — **not recommended** without checking the claim and the trademark use.

Keep the "launch estimates" sentence, and keep the new line visually secondary (muted body text, same size as the intro).

**Effort / risk.** S. Low for option 1; medium for 2 or 3 (a factual claim the site must keep true). I am not giving legal advice; this is the cautious option.

**Test.** Visual check at three widths.

---

## Phase A addendum: findings from the first Groq test (2026-10-28)

Read-only investigation, no code changed. Evidence: `.next/dev/logs/next-development.log` (the latest dev session), `.env.local` (names and lengths only, no values), and the code. All three Groq variables are set and well formed: `GROQ_API_KEY` (length 56), `WRITER_PROVIDER` (exactly `groq`), `GROQ_WRITER_MODEL` (exactly `openai/gpt-oss-120b`), and `GOOGLE_GENERATIVE_AI_API_KEY` (length 53). No model overrides or mock flag are set. `.env.local` is git-ignored.

### What each section runs on today

| Section | Role (`SECTION_ROLE`, `generate.ts`) | Chain, first choice first |
|---|---|---|
| hooks | fast | `gemini-3.5-flash-lite`, `gemini-3.8-flash`, then Groq |
| clips | fast | the same as hooks |
| thread | writer | Groq `openai/gpt-oss-120b`, `gemini-3.8-flash`, `gemini-3.5-flash-lite` |
| linkedin | writer | the same as thread |
| newsletter | writer | the same as thread |

So Groq writes only the three writer sections. Hooks and clips never use Groq unless both Gemini models fail (`modelChain` in `models.ts`).

The fallback logic (`runSection` in `generate.ts`): the chain is re-sorted by health (`orderByHealth`), the first model starts, and if it has produced no content after 6 seconds (`HEDGE_AFTER_MS`) the next model starts in parallel; the first to produce content wins and cancels the others. If a model errors, the next one starts at once. A model with no output after 20 seconds is abandoned. Retries are off (`maxRetries: 0`).

### A10. LinkedIn falls back because Groq rejects its output (1a)

- **What the log shows.** `linkedin failed on groq:openai/gpt-oss-120b: 400 Failed to validate JSON. Please adjust your prompt. See 'failed_generation' for more details.` Then linkedin finished on the fallback at 9.6 s, while thread (5.4 s) and newsletter (6.2 s) finished on Groq with no failure logged. This is the whole story of that run: it was not a quota or a capacity problem.
- **Root cause.** The writer sections ask for a structured JSON object (`Output.object`, `generate.ts`). The Groq SDK defaults to server-side JSON-schema mode (`structuredOutputs` is true), and Groq refuses the response when the model's JSON does not validate. LinkedIn is the longest single string (1,100 to 1,700 characters with many line breaks), the likeliest to break. I cannot see the rejected text from here, so I do not yet know whether it was truncated, badly escaped, or the wrong shape. A reasoning model such as `gpt-oss-120b` can spend its output budget thinking; I set no `reasoningEffort` and no output limit for it.
- **Two knock-on effects, both in the code.**
  1. **The failure demotes Groq for everything.** Any failure calls `markModelFailure`, which moves Groq to the back for 90 seconds (`models.ts`). A run started in that window, or sections starting late, will go to Gemini first. One bad LinkedIn can therefore make the next run use Gemini for all three writer sections. A 400 "invalid output" is about one response, not about the model being unhealthy.
  2. **The fallback is called "lighter" when it is not.** `generate.ts` emits the notice whenever the winning model differs from the first choice. `gemini-3.8-flash` is the full Gemini writer, not a lighter model, but the banner says it is.
- **Proposed fix.**
  1. Classify a 400 validation error as `invalid-output`. It does not mark the model unhealthy.
  2. Retry the same model once for `invalid-output` before falling back, since the same prompt often succeeds on a second sampling.
  3. Set `providerOptions.groq.reasoningEffort` to `low` for these tasks and a generous output limit, after reading the SDK's option names in `node_modules/@ai-sdk/groq` (it exposes `reasoningEffort`, `reasoningFormat` and `structuredOutputs`).
  4. Log the failure's size and finish reason, never its text (see A15), so the next failure tells us why.
  5. If it keeps failing, test `structuredOutputs: false` (plain JSON mode with the schema in the prompt) for the LinkedIn section only.
- **Files.** `lib/server/errors.ts`, `lib/server/models.ts`, `lib/server/generate.ts`, `tests/errors.test.ts`, `tests/models.test.ts`.
- **Test.** Unit: classifier maps the 400 text to `invalid-output`; that kind does not mark a model unhealthy; one retry then fallback, using an injected failing model. Live, once: a LinkedIn run on Groq repeated a few times, counting how often it falls back.

### A11. The Groq configuration check and the variables it reads (1b)

- **Where.** `groqWriterId()` in `lib/server/models.ts`. It requires `WRITER_PROVIDER` to be exactly `groq` (case-insensitive), then requires both `GROQ_API_KEY` and `GROQ_WRITER_MODEL`. If either is missing it logs once per process: `WRITER_PROVIDER=groq needs GROQ_API_KEY and GROQ_WRITER_MODEL. Writing with Gemini instead.` and uses Gemini.
- **Every variable the Groq path reads.** `WRITER_PROVIDER`, `GROQ_API_KEY` (read for the check, passed to `createGroq`, and also the SDK's own default), and `GROQ_WRITER_MODEL`. Nothing else: the SDK reads no base URL variable. `GOOGLE_GENERATIVE_AI_API_KEY` is still required, because hooks and clips run on Gemini first and Gemini is Groq's fallback.
- **Why you saw the warning.** All three are set now, so the warning came from a server that started before they were added: Next reads `.env.local` when the server starts, and the check reads `process.env` as it was then. I cannot prove it, because the log file was reset at the 12:36 restart and the warning is not in it. The check also runs again on every call, so one unset variable repeats the fallback silently after the single warning.
- **Proposed fix.** Make the status visible instead of a one-off log line: `/api/health` already returns `models`; add `writer: { provider, model, groqConfigured: true|false, missing: ["GROQ_WRITER_MODEL"] }`, listing only variable names, never values. Log the resolved provider once at startup of the first request (`provider=groq model=openai/gpt-oss-120b`).
- **Files.** `lib/server/models.ts`, `app/api/health/route.ts`, `tests/models.test.ts`.
- **Test.** Unit with env stubs: each missing variable is named in `missing`; no value appears in the output.

### A12. A 503 gets no retry, and one transient failure demotes a model (1c)

- **What happens now.** `maxRetries` is 0 and there is no backoff. On a 503 "high demand" from `gemini-3.8-flash`, `classifyFailure` says `overloaded`, the model is marked unhealthy for 90 seconds, and the next model in the chain starts immediately; that is `gemini-3.5-flash-lite`, or Groq first when it is the leader. The final user message for a section that fails everywhere is the "busy right now" text, which is accurate.
- **Is it sensible?** The failover is, and it is quick. Two things are not: (1) a Google 503 usually clears within seconds, yet the first one sends the section to a weaker model and pushes the full model to the back for 90 seconds, which then degrades the next sections too; (2) the `Retry-After` header on a 429 or 503 is available on the error object and is ignored.
- **Proposed fix.** For `overloaded` and `burst` only: one retry of the same model after a short jittered wait (about 1.5 to 3 seconds, or the `Retry-After` value when it is under 5 seconds), as long as the section's time budget allows; mark the model unhealthy only if that retry also fails. `daily-quota` and `invalid-output` follow their own rules (A10).
- **Files.** `lib/server/generate.ts`, `lib/server/errors.ts`, `tests/errors.test.ts`, a new `tests/generate-retry.test.ts` using a fake model.
- **Test.** Unit with a fake model that fails with 503 once then succeeds: one section, one retry, the first model used, no demotion. Fails twice: falls back and marks unhealthy. Time is injected so the test does not sleep.

### A13. The fallback banner names neither the section nor the reason (1d)

- **Where it is built.** `components/studio/Studio.tsx`, the block that renders when `campaign.degraded` is non-empty. The section names come from `SECTION_NAMES`. The text is fixed: "The main writing model was not available, so … was written by a lighter one and may read flatter."
- **Why it cannot say why.** The server's `notice` event does carry a `reason`, but the reducer in `hooks/useGeneration.ts` keeps only the section ids (`degraded: SectionId[]`), so the reason is thrown away. And the reason itself is thin: `generate.ts` only knows `daily-limit` or `unavailable`, decided by whether the first-choice model is currently marked exhausted. It does not look at why this attempt failed, and it does not cover "it was just too slow" (the 6 second hedge) at all.
- **Proposed fix.**
  1. The server derives the reason from the attempt log (A15): `daily-limit`, `busy` (503 or burst), `invalid-output`, `too-slow`, or `error`.
  2. The event carries `{ section, reason, from, to }` for each fallback; the campaign stores `degraded: Array<{ section, reason }>`.
  3. Only call it "lighter" when the model that wrote it really is the lighter tier (`gemini-3.5-flash-lite`). A fallback to `gemini-3.8-flash` says "backup model", not "lighter".
  4. Friendly copy, one line per distinct reason, for example: "LinkedIn was written by a backup model because the main one returned an unusable answer. Regenerate it for the usual version." / "The X thread and newsletter were written by a backup model because the main one was busy."
- **Files.** `lib/types.ts`, `lib/server/generate.ts`, `hooks/useGeneration.ts`, `components/studio/Studio.tsx`, `e2e/studio.spec.ts`.
- **Test.** Unit for the reason mapping and copy; Playwright with a mocked `notice` per reason, asserting the section name and the wording.

### A14. Timestamps leak into the post text (2a)

- **Root cause (verified in `lib/transcript.ts` `toPromptTranscript` and `prompts.ts`).** For a timed source, the transcript given to the model is full of markers like `[25s 0:25]`, and the source block tells the model: "Timestamps appear as [123s 2:03] markers. When asked for a second, use the integer before the 's'." That note is meant for the thread's `sourceSec` and the clip start. But the same block goes to **every** section, and the model reads the markers as facts about the video: "At 25 seconds I started writing the solution in plain English". Nothing in the prompt forbids it.
- **It also explains the "Number not in the talk" flags.** The claim check compares numbers with the plain text, where the markers are removed (`plainText`), so "25" and "53" are correctly reported as figures the speaker never said. The check is working; the cause is upstream.
- **Proposed fix, in three layers.**
  1. **Give timestamps only to the sections that need them.** Thread and clips (`sourceSec`, `startSec`) and YouTube chapters get the timed transcript. Hooks, LinkedIn, newsletter, article and captions get the plain transcript. The cost is two transcript variants instead of one shared prefix, so the provider's prompt cache is shared by the timed sections and by the plain sections, not by all eight. A small speed trade for removing the cause.
  2. **Say it in the prompt:** "Time markers like [25s 0:25] are for the sourceSec field only. Never write seconds, minutes or timestamps in any post."
  3. **Catch what still slips.** A deterministic check in `lib/claims.ts` for `at 25 seconds`, `at 0:25`, `(0:25)`, `[25s]`, `after 53 seconds`. A leading clause such as "At 25 seconds, " is stripped automatically in post-processing (the sentence stays correct without it); anything else is flagged with a new reason "timestamp in the text".
- **Files.** `lib/server/generate.ts` (which transcript each section gets), `lib/server/prompts.ts`, `lib/claims.ts`, `lib/types.ts` (new flag reason), `lib/flags.ts` (its label), `evals/issues.ts` (new `timestampLeaks` metric), `evals/fixtures/voice-talk` (a timed bad output with "At 25 seconds I…").
- **Test.** Unit: the strip and flag table (leading clause stripped, mid-sentence flagged, "25 seconds" in a quote left alone when the transcript really says it). Prompt test: LinkedIn and newsletter source blocks contain no `[…s …]` markers; thread and clips do. Harness: the bad fixture scores `timestampLeaks > 0`, the good one 0.

### A15. First person on someone else's video (2b)

Three causes, found by reading the prompt, the default rule, and what the product does with its own checker.

1. **The first line of the system prompt contradicts the rule.** `prompts.ts:50` opens with "You are ScriptMatrix, a ghostwriter … Your posts are published under the speaker's name." That sentence is in every mode, above the voice block. In "Someone else's" mode the first thing the model reads says the posts are the speaker's; the later rule says the opposite. The model follows the first, strongest instruction. This is the likely main cause.
2. **A pasted transcript is treated as "Mine".** `resolvePerspective` (`lib/perspective.ts:45`) returns "own" for a pasted transcript with no channel, so an untouched chip reads "Auto · Mine". You decided the default is "Someone else's"; I kept a "pasted means mine" rule from the first draft, which contradicts you. If your test chip said "Auto · Mine", that alone explains the first person; if you had set it to "Someone else's", causes 1 and 3 apply.
3. **Nothing in the product checks the output.** I built `findPovLeaks` (`lib/perspective.ts`) but only the eval harness uses it. A first-person retelling of the speaker's story is never flagged or fixed in the studio. And the tone "Founder notes" ("First person: what you tried and learned", `lib/types.ts` and `lib/style-labels.ts`) asks for first person outright and conflicts with "Someone else's".
- **Proposed fix.**
  1. Rewrite the opening line per mode. Own: "Your posts are published under the speaker's name." Other: "You write posts for someone sharing {speaker or 'a speaker'}'s talk. The posts go out under the sharer's name, and the speaker's words and stories stay the speaker's."
  2. Remove the pasted rule. A pasted transcript defaults to "Someone else's"; "Mine" comes from a remembered choice for that channel or a Brand kit match, or the person picking it. With no channel to remember, the chip stays "Auto · Someone else's" and the person flips it once.
  3. When "Someone else's" is active, the "Founder notes" tone is overridden: the studio shows "Not used for someone else's video" on that tone, and the prompt ignores its first-person wording.
  4. Run `findPovLeaks` on the server for "Someone else's" runs and emit a flag per leaked sentence (new reason "speaker's story as yours"), with "Rewrite as commentary" using the existing grounded rewrite plus an instruction to attribute.
  5. Give the model a positive example in the prompt, since a reasoning model follows "write X" better than "never write Y": one two-line before/after of a first-person sentence turned into attributed commentary.
- **Files.** `lib/server/prompts.ts`, `lib/perspective.ts`, `lib/server/generate.ts`, `lib/types.ts`, `lib/flags.ts`, `components/studio/StyleChips.tsx`, `lib/style-labels.ts`, `tests/claims.test.ts`, `tests/prompts.test.ts`.
- **Test.** Unit: the "other" prompt has no "published under the speaker's name" line; pasted defaults to other; a remembered or Brand kit match still gives own. Fixture: the existing bad output scores `povLeaks`, and a new timed bad output with "I started writing…" is flagged. One live run on the pasted transcript from your test, set to Someone else's, comparing before and after.

### A16. Tighten the writer so it does not invent numbers or claims (2c)

- **Finding.** Most of the "Number not in the talk" flags you saw trace to A14 (the markers). Anything left comes from the model counting or rounding for itself ("3 steps", "about 10 minutes") or using a figure from its own memory, which the existing CLAIMS block forbids in general terms only.
- **Proposed fix.**
  1. Add to the CLAIMS block: "Use a number only if it appears in the transcript as that figure. Do not count things, add figures up, round, or convert units. When the talk gives no number, describe without one."
  2. Give the model the numbers it may use: extract the figures the transcript contains (digits and number words) into a short `NUMBERS IN THE TALK` line in the source block, next to `TERMS`. This is deterministic and cheap, and the model copies instead of inventing.
  3. Keep the check as the safety net. Its severity rules already treat small counts that the talk supports as minor.
- **Files.** `lib/server/prompts.ts`, a new `numbersBlock` in `lib/terms.ts` (or `lib/claims.ts`), `lib/server/generate.ts`, `tests/prompts.test.ts`, `tests/claims.test.ts`.
- **Test.** Unit: the extraction (including "four thousand" and "$50,000"); prompt contains the rule and the numbers line. Harness: `unsupportedClaims` on a live run before and after.

### A17. One log line per section, no secrets (provider logging)

- **Today.** The only per-run line is `[ScriptMatrix] <source> source=… clips=… total=…`, and a warning per failed attempt with its message. Nothing says which model wrote each section, so the question "why did LinkedIn change model?" needed the raw warning.
- **Proposed.** `runSection` records each attempt as `{ provider, model, outcome, kind, ms }` and writes one line per section when it ends:
  `[ScriptMatrix] section=linkedin provider=groq model=openai/gpt-oss-120b outcome=fallback to=gemini/gemini-3.8-flash reason=invalid-output status=400 ms=9637`
  and, for a section served by its first choice: `… section=thread provider=groq model=openai/gpt-oss-120b outcome=ok ms=5371`.
  Only provider, model id, outcome, a reason kind, the HTTP status, timings and the size of a rejected response are logged. Never keys, headers, prompts, transcripts or response text; messages are reduced to a kind. The same record feeds the banner reasons (A13).
- **Files.** `lib/server/generate.ts`, `lib/server/errors.ts`, a new `tests/log-line.test.ts`.
- **Test.** Unit: the formatter output for ok, retry, fallback and total failure; a test asserts that a fake error carrying an API key in its message does not leak it into the line.

### Decisions that stay as you set them

- "Whose video" defaults to "Someone else's" unless the channel matches the Brand kit; the last choice is remembered per channel (A15 removes my pasted exception).
- Groq is used only when `WRITER_PROVIDER=groq` and `GROQ_API_KEY` are set (and `GROQ_WRITER_MODEL`, which the code also needs); `WRITER_PROVIDER` defaults to `gemini`.
- Free plan: 3 videos a month per browser, plus a global daily cap of 4 full runs (`GLOBAL_DAILY_RUN_CAP`, default 4, can be switched off) with a friendly "free beta spots are used up" message showing the reset time in the user's timezone, and a Beta note on the Free card. Still item 9, Phase B.

### Proposed order for the rest of Phase A

Fix what makes the output wrong before what makes it sound better, and put the diagnostics first so the fixes can be seen working.

1. **A17** logging (small; every later step is easier to check).
2. **A15** point of view (prompt line, pasted default, product-side check, tone conflict).
3. **A14** timestamps (plain transcript for most sections, prompt rule, strip and flag).
4. **A10** Groq invalid-output (classify, no demotion, one retry, reasoning effort).
5. **A12** 503 retry with backoff.
6. **A13** the banner with section and reason (needs A17 and A10 first).
7. **A16** numbers rule and the numbers line.
8. **A11** health endpoint and the visible Groq status.

After each of 2, 3 and 4, one live run of the pasted transcript from your test (about 5 requests), compared with the saved baseline through `npm run evals:compare`.

## Coverage check: every item and its phase

| Item | Where |
|---|---|
| 1, 13 | Phase A |
| 2, 14 | Phase A |
| 3, 4 | Phase A |
| 5 | Phase B |
| 6 | A0 in Phase A, rest in B |
| 7, 8 | Phase A |
| 9 | Phase B |
| 10 | Phase C |
| 11, 12 | Phase B |
| 15 | Phase C |
| 16, 17 | Phase B |
| 18 | Phase C |
| 19 | Phase B |

## Cost and quota notes

- Phase A adds **no model requests to a normal run.** The claim check, consistency check, term recovery and clip scoring are deterministic code.
- Model calls added, all on demand: "Rewrite from transcript" / "Fix the list" (1 each), "Check with AI" (1 per section), "Rewrite in my voice" (2), and the clip over-generation (a larger request to the same fast call, not an extra one).
- Verification of prompt work is the expensive part: 5 requests per live run against a 20 per day writer cap. I plan about one live run per prompt change.

## Things I will not do

- No account, key, billing, hosting, domain or legal step.
- No competitor named in copy.
- No changes to the design tokens, fonts or the dark-first / light theme structure.
- No code until you approve this plan.

## Open questions for you

1. **Phase order.** Are you happy with the harness slice (A0) coming first, and with 13 and 14 shipping inside Phase A with items 1 and 2?
2. ~~Default for "Whose video is this?"~~ **Decided:** "Someone else's" unless the channel matches the Brand kit, and the last choice per channel is remembered from history. (Recorded in item 1.)
3. **Speaker name.** Is an optional "Speaker" field acceptable, or should the model alone infer the name from the title and transcript?
4. **Claim-check strictness.** Should flagged sentences be **flagged only** (my plan), or should the studio also **auto-rewrite** unsupported sentences before showing them? Auto-rewrite hides what changed, so I would not, but it is your call.
5. **AI adjudication.** The model-based "Check with AI" costs a request. On demand only (my plan), or never, keeping everything deterministic?
6. ~~Groq opt-in~~ **Decided:** both `WRITER_PROVIDER=groq` and `GROQ_API_KEY` are required; `WRITER_PROVIDER` defaults to `gemini`. (Recorded in item 8.)
7. ~~Free-plan unit~~ **Decided:** keep 3 videos a month per browser, plus a global daily cap (`GLOBAL_DAILY_RUN_CAP`, default 4, off-switchable), a Beta note on the Free card, and a reset time shown in the user's timezone. (Recorded in item 9.)
8. **Saved voices.** Free copy says "one saved voice", the code allows ten. Change the copy or the code?
9. **Acronym recovery.** The term-recovery step only fires on explicit patterns ("stands for", a quoted word followed by its expansion). I think that is the right trade of precision over recall; say if you want a wider net.
10. **Pricing line.** Option 1 (no comparison) is my recommendation. Do you want option 2?
11. **Item 15.** What browser, device and scroll speed showed the blank headings? I could not reproduce it from the code.
12. **Example cards.** Should a click start a run immediately (about 5 requests of the daily quota), or select the card and highlight "Write my posts"? I plan the first, with the cost shown on the card.
13. **Phase placement of 9 and 10.** I put 9 in B and 10 in C. Tell me if either should move.

14. **Cap and Groq.** When `WRITER_PROVIDER=groq` is active, should the daily cap default to off automatically, or stay at 4 until you change it?
15. **Cap count with no Supabase.** The count is in memory without a shared store: exact on one long-running server, approximate on serverless. Is that acceptable until accounts are live?
16. **Reset time.** I will check Google's current free-tier reset time before choosing the default for `DAILY_RESET_TZ`. If you already know it, tell me and I will use that.
17. **Channel memory.** Remembered per-channel choices live in history, so "Clear history" forgets them. Is that fine, or should they live in prefs and survive a clear?

Waiting for your approval before any code changes.
