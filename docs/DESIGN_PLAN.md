# Design plan: one system for the whole product

Status: **plan only, nothing changed.** Written 2026-10-28. Waiting for approval before any code is touched.

Scope: the landing page, the studio (start screen, results, sheets, popovers), login, share, legal, 404, error and the Open Graph image. Out of scope and left alone: generation logic, prompts, API routes, auth, billing, storage.

Note on the brief: the request was cut off at "The studio can offer a dark mode via". I have assumed it means "via the existing theme toggle in the studio header". Section 7 lists this as a decision to confirm.

---

## 1. How the findings were checked

The known problems were checked against a **production build** (`npm run build && npm run start -p 3100`), not the dev server. A throwaway Playwright script (deleted afterwards) measured each page at **375×812, 757×1000 and 1280×800**. It recorded:

- layout shift
- elements wider than the viewport
- tap-target sizes
- keyboard focus on the first 60 tab stops
- bytes transferred by type
- console warnings
- `/api/me` requests
- the studio's landmarks and fonts

Contrast ratios were calculated from the token values with the WCAG formula. The full measurements are in the session scratchpad. The table below has what matters.

## 2. The known problems: findings and fixes

| # | Problem | Finding | Fix |
|---|---|---|---|
| 1 | Studio has another theme, fonts and accent | **Confirmed.** The studio paints `#07080b` and uses Geist and Bricolage Grotesque with an indigo accent, a violet/cyan "aurora", gradient text and glass bars. The landing uses Erode, white, grey, ink and mint. | Section 3: one token set and one type pairing for both, then the phased migration in section 5. |
| 2 | Below ~800px the tape and steno photos vanish, leaving flat tiles | **Confirmed.** At 860px and below, `.t-tape`, `.t-steno`, `.t-light` (the video) and `.t-grey-b` are `display:none`. What's left at 375 and 757 is 2 photos and 3 flat tiles (mint, ink, grey), which reads as missing images. | Rebuild the small-screen mosaic so every cell is a picture except one mint tile (section 4.1). |
| 3 | At 1280px the mosaic takes ~40% of the screen, and the headline sits lower and to the right of the intro | **Confirmed.** The band is 52% of an 800px-tall screen (416px). The `h1` starts at x=547 on the 42% axis, while the intro and form start at the left margin at the same height. The eye lands on the paragraph first, then jumps right and up to the title. | Shorter band and title first, on the left margin, with intro and form beneath (section 4.1). |
| 4 | Studio has no `<main>` | **Partly true.** The results view has `<main>` (`Studio.tsx:494`). The empty start screen (`StartView`) has none, so the first thing every visitor sees has no main landmark. | Wrap the start state in `<main>` too, with one `<main>` per state and the header outside it. |
| 5 | `/api/me` is called twice on studio load | **Dev only for the studio.** The production build makes **one** call. The double call is React Strict Mode running effects twice in development. **But the landing page does make two real calls:** each of the two `PlanCta`s on the pricing table runs its own `useAccount()` fetch. | Share one request: a module-level cached promise in `useAccount`, so every caller on a page reuses it. Logic is unchanged. |
| 6 | "reporter-1.jpg preloaded but not used" | **Dev only.** The production console shows no warnings at any width. The cause is `priority` on the first mosaic image, which is deprecated in Next 16. It inserts a `<link rel=preload>` whose responsive size may not match the image the browser picks. | Replace `priority` with `fetchPriority="high"` and `loading="eager"`, as the Next 16 image docs recommend. No preload link. |
| 7 | One `<img>` ~6px past the viewport at 375 | **Confirmed, and at every width:** +2.5px at 375, +5px at 757, +4.3px at 1280. It is the slow "drift" scale (1.12 → 1.04) on the mosaic photos: the rightmost image's box grows past the edge. It's clipped, so nothing scrolls, but it's sloppy. | Drop the scale drift. The typing clip is already the page's moving picture, so the drift adds nothing. |
| 8 | Big empty mint area above the LinkedIn card at 757 | **A bug, not a pinned chapter.** Nothing is pinned. Each chapter is `min-height: 100svh` with its card centred vertically. At 757×1000 the LinkedIn card is only 285px tall, so it floats with **275px** of empty mint above it (and about as much below). The scroll effect only clips the edges and scales the card; it doesn't hold the section. | Chapters size to their content with fixed generous padding. The card sits under its heading on tablet and phone; the full-height chapter stays only on wide screens where the card fills it. |

### The extra checks

| Check | Result | Action |
|---|---|---|
| Contrast, ink `#232323` on white | 15.7:1 | Keep |
| Contrast, grey `#5f5f5f` on white / on `#f3f3f3` | 6.4:1 / 5.8:1, passes AA | Keep for secondary text only; running text stays ink |
| Contrast, mint `#a1ffcb` as text on white | **1.2:1, fails** (mint is not used as text anywhere today) | Rule: mint is never text on light grounds |
| Contrast, ink on mint / mint on ink | 13.2:1 both ways | Mint can be text **on dark** grounds |
| Contrast, green `#14633f` on white / on `#d8f6e5` | 7.3:1 / 6.3:1 | Use as the light theme's accent text colour |
| Mint button on white | The fill is 1.2:1 against the page. It works through its ink label, but it looks faint. | Section 3.3: the primary button is ink on light grounds and mint on dark grounds |
| Keyboard focus | All of the first 60 tab stops on the landing show a visible outline at all three widths. The studio was not measured. | Audit the studio in phase 5; one focus style for both themes |
| Tap targets under 44px (phone) | Header links (26–30px tall), "Paste a transcript instead", the Source Strip pins (16×20), "Said at" receipts (20px), "see more", "Try it on your video", every footer link, the credit links | Give links and receipts a 44px hit area through padding (the look doesn't change). The strip pins get a 44px invisible hit box around the visible diamond. |
| Reduced motion | The headline reveal, scroll-driven entrances and chapter growth all stop under `prefers-reduced-motion`, and the video is hidden. | Keep. Also stop the video from downloading at all under reduced motion (next row). |
| Image weight | 114–151 KB of images per width after `next/image` resizing | Fine |
| Hero video `typing.webm` | **1.94 MB downloaded at every width, including phones and reduced motion where it is `display:none`.** An autoplay video still fetches when hidden. | Mount the `<video>` only when the screen is at least 861px wide **and** motion is allowed. Otherwise show the poster as a still. Phones save 1.9 MB. |
| Fonts | 352 KB per landing load: Erode from Fontshare, plus Geist, Bricolage, Literata and JetBrains Mono, which the root layout loads on every page | After section 3.2 only two families remain, both self-hosted. Target: under 180 KB. |
| Layout shift (CLS) | 0.015 at 375, 0.001 at 757, 0.006 at 1280 (good is under 0.1) | Keep it there. Self-hosting Erode with a size-adjusted fallback also removes the font-swap risk. |

## 3. The design system (shared by landing and studio)

Principles:

- The landing's look wins.
- The studio keeps everything that makes it fast to work in: dense controls, quiet borders, and the Source Strip as the signature object.
- The **token names stay the same** (`--paper`, `--surface`, `--ink`, `--accent` and so on). Only their values change, so most components follow without being touched.
- New names are added only where a role is missing.

### 3.1 Colour

| Token | Role | Light | Dark |
|---|---|---|---|
| `--paper` | Page ground | `#ffffff` | `#141514` |
| `--surface` | Cards, inputs, sheets | `#ffffff` | `#1c1e1d` |
| `--sage` (keep name) | Sunken or alternate band, hover fill, chip | `#f3f3f3` | `#242725` |
| `--ink` | Headings, body | `#232323` | `#f2f3f1` |
| `--muted` | Secondary text | `#5f5f5f` (6.4:1) | `#a9adaa` (~8:1 on paper) |
| `--line` | Borders, **studio and fragments only** | `#e2e2e2` | `#2f3230` |
| `--mint` (new) | Brand fill: action on dark, whole fields, "verified" | `#a1ffcb` | `#a1ffcb` |
| `--accent` | Links, receipts, focus, selection | `#14633f` (7.3:1) | `#a1ffcb` (13:1 on paper) |
| `--accent-soft` | Receipt and thesis wash | `#d8f6e5` | `#1d3328` |
| `--on-accent` | Text on an accent fill | `#ffffff` | `#232323` |
| `--studio` | Source Strip ground (dark in both themes) | `#232323` | `#0e0f0e` |
| `--studio-bar` / `-dim` | Played / unplayed bars | `#a1ffcb` / `#4d524f` | same |
| `--ok`, `--ok-soft` | Verified | = accent / accent-soft | = accent / accent-soft |
| `--warn`, `--warn-soft` | Paraphrased, machine-made | `#8a4a08` / `#f6e7cf` | `#f0b45f` / `#2d2211` |
| `--live`, `--live-soft` (new) | Error, over limit, generating | `#b3321f` / `#fbe3df` | `#ff8a76` / `#3a1a15` |

**Rules**

- **Mint is the colour of proof.** It marks the action, the verified state, played bars and whole fields of colour. It is never text on a light ground.
- **One accent.** The indigo, violet and cyan glows, gradient text, `.aurora`, `.grid-fade`, `.text-fade`, `.text-accent-grad` and `.btn-glow` are removed.
- **Status colours only report a state.** Every new pair is measured to 4.5:1 before it ships.
- **Hard-coded colours go.** The Source Strip's `#8c9aff` pin and indigo playhead glow, and the avatar's indigo-to-violet gradient, become tokens. The avatar becomes a flat `--sage` circle with ink initials.

### 3.2 Type

| Role | Family | Use |
|---|---|---|
| Display and headings | **Erode** 500/600, tracking -0.03 to -0.055em, leading 0.9–1.1 | Every heading on every page, the wordmark, prices, big figures |
| Interface | **Geist**, already in the project | Body text in the studio, controls, labels, tabs, chips, tables, counters (tabular figures), post text for X |
| Reading | **Erode** 400 | Landing running text; long-form output in the studio (LinkedIn, newsletter, article, quotes) |

This is two families, down from five. **Bricolage Grotesque, Literata and JetBrains Mono are dropped.** Timecodes and counters use Geist's tabular figures, not monospace.

- **Why Geist for the studio:** it's built for interface text at 13–15px, it's already self-hosted through `next/font`, and its plain grotesk stays out of the way of a chiselled serif. Switzer (Fontshare) is the alternative if you want a little more character, but it would be a new download.
- **Erode is self-hosted** with `next/font/local`, three weights as woff2, so it no longer loads at runtime from Fontshare. Before shipping, **confirm Erode's licence (ITF Free Font License) allows self-hosting for a commercial product.**

Scale: five steps per surface, shared names.

| Step | Landing | Studio |
|---|---|---|
| `--step-small` | 14–15px | 13px |
| `--step-body` | 17–19px | 15px (16px for post text) |
| `--step-lead` | 20–26px | 18–20px |
| `--step-head` | 32–64px | 28–40px |
| `--step-display` | 56–112px | not used |

Sentence case everywhere. No tracked capitals, no eyebrow labels.

### 3.3 Components

- **Corners:** square everywhere (radius 0), decided once. The only round things are avatars and the playhead knob.
- **Borders:** none on the landing, which separates with tone steps. The studio and product fragments may use 1px `--line` borders, as app screens normally do.
- **Shadows:** none at rest. One `--shadow-pop` for things that truly float: popovers, menus, the sheet, the floating action bar, toasts.
- **Buttons:**
  - Primary on light grounds is an **ink fill with white text**. Primary on dark or ink grounds is a **mint fill with ink text**.
  - Secondary is a `--sage` fill, and quiet is text only.
  - Heights are 32, 40, 52 (landing) and 56 (closing call to action).
  - Pressed scales to 0.97, and there's no glow.
- **Inputs:** a `--sage` fill with no border. On focus the fill goes to `--surface` with a 2px ink outline (mint in dark). Height 48 in the studio, 56 on the landing. Placeholders in `--muted`.
- **Cards** (post cards, source card): `--surface`, a 1px `--line` border, square, no sheen and no shadow. Hover tints the border toward ink only.
- **Chips** (Tone, For, Voice, Whose video): square, `--sage` fill, 36px tall (44px hit area on touch).
- **Badges and receipts:** square, accent-soft with accent text. Verified is mint with ink text, paraphrased is warn-soft, and not found is ink with white text, matching the landing's quote table.
- **Header:**
  - Landing: the wordmark block, mint tab and action.
  - Studio: the same wordmark block, then a plain solid `--paper` bar with quiet text buttons. No glass blur.
- **Focus:** a 2px solid outline in `--ink` (mint on dark grounds) with a 2px offset, on every control.
- **Hit areas:** at least 44×44 on touch, through padding or a `::before` hit box.

### 3.4 Space and layout

- 4px base: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128.
- Page margin `clamp(16px, 2.2vw, 32px)`. Landing sections are 128–240px apart.
- The studio keeps its widths: 860px for results and 760px for the start screen.

### 3.5 Motion

- Durations: 120ms for press, 200ms for hover and colour, 420–900ms for entrances. Easing `cubic-bezier(0.16, 1, 0.3, 1)`.
- Transform and opacity only, never `transition: all`.
- One signature move per surface:
  - Landing: the masked headline.
  - Studio: the writing caret and the strip bars rising once.
- Scroll effects are CSS (`animation-timeline: view()`) inside `prefers-reduced-motion: no-preference`. Content is visible without them.
- Video only when motion is allowed and the screen is wide. Reduced motion shows the poster still.

## 4. Changes by surface

### 4.1 Landing

**Hero, wide screens**
- The mosaic band drops from 52% to about 32% of the screen height (260–300px at 800px tall).
- The title moves to the left margin and runs across, so it is the first thing read.
- Under it, on one shared top line: the intro sentence in columns 1–5, and the input with its button on the 42% axis (columns 6–12).
- Reading order and visual order then both run title → sentence → form, and the form stays above the fold at 1280×800.

**Hero, tablet and phone**
- A new mosaic where every cell is a picture except one mint tile.
- Phone (3×2): reporter (2 columns) · stenotype ad (spans both rows, it is portrait) · tape recorder · mint.
- Tablet (4×2): adds the second reporter frame and the typing poster as a still.

**Fixes from section 2**
- No preload warning; drop the image drift.
- Chapters size to content.
- The video mounts only on wide screens with motion allowed.
- 44px hit areas.
- One shared `/api/me` request.

**Tokens:** `.pr`'s local palette is replaced by the shared tokens from section 3. Nothing about the look changes except the primary button: ink on light, mint on dark.

**Dark mode:** none on the landing for now; it stays light. The studio's theme choice doesn't affect it.

### 4.2 Studio

**Shell**
- The header gets the wordmark block and a solid bar instead of glass.
- The start screen gets a `<main>`.
- The start-screen heading ("What are we writing from?") becomes Erode, left-aligned on a phone and centred on wide screens. Aurora and gradient text are removed.

**Input:** the source panel input and the Write button follow section 3.3.

**Results:** the source card, Source Strip (mint bars, mint pins, plain white playhead), channel tabs, post cards (`EditableBlock`), verification badges, Week plan, extras panels and the floating action pill (solid, with a pop shadow) all follow section 3.3.

**Sheets and popovers:** History, Brand kit, Restyle, Shortcuts and the style-chip popovers become square, solid and pop-shadowed.

**Platform previews:** the post previews keep their platform shape (avatar, name, handle, counter, fold). They are the one place a platform's own conventions win.

**Usability:** kept as is. Keyboard shortcuts, the strip as an ARIA slider, Copy always visible, Refine on hover or focus, undo and redo.

### 4.3 Other pages

- Login, share, legal, 404 and error move to the landing's header and footer pattern, in a lighter version without the mosaic.
- The Open Graph image and `icon.svg` change to ink, white and mint, with the title in Erode.
- `themeColor` in `app/layout.tsx` follows the active theme.

## 5. Order of work (each phase ends green before the next starts)

| Phase | What | Done when |
|---|---|---|
| 0. Foundation | Rewrite the token block in `app/globals.css` for both themes; self-host Erode; drop three font families; remove the glow, gradient and glass classes; shared button, input, card and chip variants in `components/ui` | tsc, lint and unit tests pass; landing looks unchanged apart from the button rule |
| 1. Landing fixes | Problems 2, 3, 6, 7, 8; video loading; hit areas; `.pr` on the shared tokens | taste-skill `inspect.mjs` 0 FAIL at 375, 757 and 1280; no element past the viewport; no video bytes on phones |
| 2. Studio shell | Header, start screen with `<main>`, source panel, style chips | `inspect.mjs --app` on `/studio`, light and dark |
| 3. Studio results | Source card, strip, tabs, post cards, badges, pill, sheets, popovers, Week plan, extras | Every studio flow covered by the e2e suite still passes |
| 4. Other pages | Login, share, legal, 404, error, OG image, icon, theme colour | Screenshots at three widths, both themes where they apply |
| 5. Verification | Keyboard pass over the whole studio; contrast check of every token pair in both themes; tap targets; reduced motion; CLS; font and image bytes; `DESIGN.md` rewritten as one system; handoff updated | Numbers recorded in this file under a "Results" heading |

Every phase is checked on the **production build** at 375, 757 and 1280 with both inspectors, then `npx playwright test` against it. Nothing is committed or pushed unless you ask.

## 6. Risks

- **Tests that encode the old look.** `e2e/studio.spec.ts` has "dark is the default theme". If the studio's default changes (decision 1 in section 7), that test has to change with your approval.
- **Changing token values changes every component at once.** That's the point, but anything that hard-codes a colour (the strip pins, the avatar gradient, `rgb(140 154 255)` in the playhead glow) will stand out. Phase 0 includes a grep for hex and `rgb(` literals in `components/`.
- **Erode licence** (section 3.2) must be confirmed before self-hosting.
- **Contrast in the dark theme** is planned from calculation, not measured on screen yet. Phase 5 measures it.

## 7. Decisions needed from you

1. **Studio default theme:** light (matches the landing, recommended), follow the system setting, or keep dark as the default. The toggle stays either way.
2. **Studio text face:** Geist (recommended; already in the project, no new download) or Switzer.
3. **Primary button colour on light grounds:** ink fill (recommended; stronger and accessible) or keep mint as on the landing today.
4. **Landing dark mode:** keep the landing light-only (recommended for now) or build it a dark version too.
5. **The end of your brief was cut off** ("The studio can offer a dark mode via …"). Tell me if it said more than "the existing toggle".

---

## Decisions (answered 2026-10-28)

1. Studio default theme: **light**. The toggle stays and remembers dark. The e2e test is now "light is the default theme".
2. Studio text face: **Geist**.
3. Primary button on light grounds: **ink**. Mint means proof: Verified, the timeline bars, the action on dark grounds.
4. Landing dark mode: **not now**. Revisit after the last phase.
5. The cut-off brief only meant the existing theme toggle.
6. Repo is **private**. Erode lives in `public/fonts/erode/` with `FFL.txt`. The full kit `Erode_Complete/` is git-ignored.

## Change forced by the Erode licence

ITF Free Font License section 02 forbids making the font "available for use by third parties through any … SaaS platform … to create, edit, customize or generate their own content". So, overriding section 3.2 above:

- **Erode is used only** for headings and for our own copy (the landing page's text, and studio interface headings such as "What are we writing from?" and panel titles).
- **Everything a user brings, generates, edits or shares is set in Geist.** That covers the posts, the newsletter, quotes, the thesis, the transcript excerpts, the video title, the title of a shared piece and the share page's reading text. `.reading` / `--font-reading` now point at Geist.
- **Quote cards** (images users download) use Geist and Georgia, never Erode.
- No font picker or style option exists, and none may offer Erode.

## Results: phases 0 to 2 and Erode (2026-10-28, uncommitted)

**Font files**
- Copied byte for byte.
- SHA-256 matches between source, copy, dev server and production for both woff2 files and `FFL.txt`.

**Font loading**
- Declared with `@font-face` as weights 300–700, read from `fvar`, with `font-display: swap`.
- Only the roman is preloaded.
- Fallback faces are Georgia with measured `size-adjust`: 91.59% at 400 and 94.08% at 500 and above.

**Network on `/` and `/studio` at 375 and 1280**
- Fonts: `Erode-Variable.woff2` and Geist's `next/font` file. The italic is declared but not used, so it isn't downloaded.
- No external requests.
- The typing video loads only at 1280.

**Layout and checks**
- CLS: 0 on the landing; 0.002 (375) and 0.0008 (1280) in the studio.
- No element past the viewport at 375, 757 or 1280 at any scroll position.
- The mosaic is all photographs plus one mint tile on phone and tablet.
- Chapters no longer float (card 12–28px under its heading).
- tsc and lint clean; 257 unit tests and 44 Playwright tests (production build) pass.
- taste-skill inspect: 0 FAIL, 0 WARN, Erode 52% and Geist 48%.

**Not started:** phase 3 (studio results), phase 4 (other pages), phase 5 (verification pass). The quote-card colours, channel tabs, post cards, badges, pill and toast shapes are still the old look and belong to phase 3.

## Results: phase 3, studio results (2026-10-28, uncommitted)

**What changed**
- **Square and solid:** channel tabs, receipts, verdict badges, skeleton bars, status dots, rewrite chips, Week plan chips, the History count, the floating action bar and the toast. Pills and rings are gone.
- **Selected tab:** marked by a tone step plus an ink rule underneath, instead of a raised shadow.
- **Verdict badges:** Verified is mint, Paraphrased is warn-soft, Not found is an ink fill, matching the landing's quote table.
- **Alerts and notes:** soft fills (`live-soft`, `warn-soft`, `accent-soft`) with no coloured outlines.
- **Inputs:** every input in the results view, sheets and popovers uses the shared `.field`.
- **Popovers and sheets:** `.float` panels with the one pop shadow; the sheet backdrop has no blur.
- **Quote card:** flat `#232323` ground, mint quote mark and played bars, text in Georgia and Geist (never Erode), no glow.

**Checks**
- tsc and lint clean; 257 unit and 44 Playwright tests pass on the production build.
- Screenshots of the results view (thread, clips, History sheet) in light and dark at 375 and 1280, plus a downloaded quote card, all reviewed.
- `inspect.mjs --app` on `/studio`: 0 FAIL once `font-not-dealt` is allowed (Geist for the interface is decision 2 and the licence).
- One warning kept: the start screen's 68px h1. It is an empty state whose only content is that question and the input.

**Still round on purpose:** avatars, the playhead and its knob.

**Next:** phase 4 (login, share, legal, 404, error, OG image, icon, theme colour), then phase 5.

## Polish pass (2026-10-28, uncommitted)

- **Tap targets (touch screens):** a shared `.hit` class in `app/globals.css` gives each control an invisible hit area of at least 44 by 44, and every `Button` uses it. Timeline pins sit too close together for a thumb, so on touch screens a row of 44px "jump" buttons under the strip replaces them; the pins stay as drawings. Wrapped rows get extra spacing so neighbouring areas don't overlap. Text fields outside a label are 44 tall on touch screens. Probe at 375 (the whole 44x44 square must land on the control): **48 of 119 failing before, 0 of 391 after**, counted across `/`, the open menu, `/studio`, every results tab and the History and Brand kit sheets.
- **One h1 per page:** the results view's h1 is the video title. Every route has exactly one.
- **Post boxes:** a real bug. They measured their height only when the text changed, so after a resize or rotation they kept the old height and scrolled inside. They now also re-fit when their width changes or the font loads.
- **Hero:** the court-reporter photograph (`reporter-2.jpg`) now runs behind the header and headline in the forest duotone. On wide screens the copy aligns left and the reporter sits in the right half. The strip below uses `reporter-1.jpg`, so no photo appears twice.
- **Header:** over the forest sections it turns solid forest, and over the footer solid ink, with light text and a light hairline. Over light sections it is 94% parchment with a darker hairline.
- **Name:** `lib/site.ts` holds `PRODUCT_NAME`. Server code, prompts and API routes still spell the name out; they were out of scope.
- **CLS:** the sign-in form and the share view now hold their space while loading (before: 0.105 and 0.104 at 768).
- **Tests:** `e2e/phone.spec.ts` adds 14 tests (tap targets, timeline jump buttons, post boxes after load, resize, rotation, Refine and Regenerate, one h1 per route). Results: 58 Playwright tests and 257 unit tests pass, and tsc and lint are clean.
