# Next steps (handoff)

Last updated 2026-10-29. Read this first when picking the work back up. The motion pass is committed as `ef576a5`
and the browser-audit fixes on top of it; nothing has been pushed. Nothing is to be committed or pushed unless the
owner asks.

Standing rules for every task: don't touch generation logic, prompts' behaviour, APIs, auth or billing; never
print or log secrets or env values; free tiers only; no invented customers, numbers or logos (the sample talk is
synthetic and labelled so); stop and wait for approval after each reported pass.

## Waiting on the owner

0. The motion pass was **approved and committed on 2026-10-29** (`ef576a5`). Open from it: whether to
   pin the headline font's optical size (77 KB to 41 KB), and mobile Lighthouse 86 vs the 90 target (app-wide floor).
1. **Approval of the "Krazelo vibe" pass**: vintage photos removed, CSS-only hero visual, two Pexels creator
   photos, Bricolage headings, devIndicators off, header-logo fix. Details in the memory note and in
   `docs/IMAGE_CREDITS.md`.
2. **Heading choice**: (a) Erode or (b) Bricolage Grotesque. The default in code is Bricolage. Switching is one
   line: `DISPLAY_FACE` in `lib/site.ts`. Each face's weights and tracking live in `app/globals.css` under
   `:root[data-display=…]`.
   - If Erode is chosen: preload switches automatically, and the Erode licence rule still applies (Erode only
     for our own headings and copy; anything a user brings, generates, edits or shares is set in Geist).
   - If Bricolage is chosen permanently: Erode's files and `@font-face` can be removed.
3. ~~Whether to git-ignore `krazelo-brand/`~~: done, it is in `.gitignore` (2026-10-29).

## Before launch

- Add account-deletion contact email to privacy page
- Replace Stripe billing code with Dodo

## Approved: the motion pass (2026-10-29)

Built in the working tree, not committed. The brief it followed is kept below. Results:
- **Hero** (`components/site/HeroVisual.tsx`): GSAP timeline, 7s loop. The chips sit at 2:44, 6:50 and 9:00, the
  true sample seconds nearest 25/55/80%. The loop starts at 90%, so the first thing that moves is the fade out.
  The CSS loop, the lime clip-path reveal and the bar "breathe" are gone (they broke transform/opacity only).
- **Proof** (`components/landing/ProofDemo.tsx`): a real `<input type="range">` (step 5s) lies over the strip, with an
  invisible 24px thumb centred on the drawn playhead and a lime focus ring. The strip is 128px tall, so the touch area
  is over 44px. ScrollTrigger scrub moves the playhead until the first drag or key press, then hands over. The cards
  stack every variant in one grid cell, so they never change height. aria-live turns on only after a person drives it.
  `SourceStrip` (the studio's own slider) is untouched.
- **Studio mock-up** (`components/site/HeroDemo.tsx`): types posts 1 to 3, 2 characters per 28ms, then a 900ms hold.
  The chip lands with an overshoot. Hidden posts keep their space. Plays once per page load; Replay is outside
  the aria-hidden picture, and it is hidden with reduced motion.
- **Micro**: `.s-btn-ink` lifts 2px with a faded-in shadow (an ::after opacity), presses to 0.97, and the arrow nudges 4px.
  The FAQ (`components/site/Faq.tsx`) is now button plus panel, with aria-expanded/controls and an inert closed panel,
  rows 0fr to 1fr, + to ×.
- **Studio**: new `components/studio/CopyButton.tsx` ("✓ Copied", resets after 1.6s) used by Copy thread, quote copy,
  extras, Week plan (item and Markdown) and Copy all. Every `Button` scales to 0.97 on press. `TimeChip` bounces in,
  140ms stagger. `.chip-in` and `.check-in` are in globals, and reduced motion removes them.
- **Loading**: `lib/motion.ts` dynamically imports gsap and ScrollTrigger at browser idle. Only the landing components use it.
  `gsap` is the only new dependency.
- **Numbers**: landing JS after: 375px 14 scripts, 220.2 KB / 656.8 KB; 1280px 16 scripts, 288.9 KB / 913.8 KB
  (+46 KB transferred, gsap plus ScrollTrigger). Lighthouse desktop: Performance 99, Accessibility 97. Mobile:
  Performance 78 to 85 between runs, Accessibility 97, CLS 0. Mobile LCP is about 4s, from the h1's existing word blur
  reveal, which was there before this pass. There is no "before" Lighthouse to compare with. The 97 is
  color-contrast flags on elements caught mid scroll-reveal fade. Resting contrast of the new text is at least 4.69.
  At 4x CPU, 375px: hero, typing and proof scrub all ran at 60fps, with no frame over 50ms.
- **Tests**: new `e2e/motion.spec.ts` (9) and a studio copy test. The landing proof test was updated for the range input.
  257 unit, 78 browser, lint and typecheck clean.

### Review fixes (2026-10-29, second round; still uncommitted, waiting for approval)
- **Hero loop**: plain CSS keyframes now, generated in HeroVisual from the true seconds, so it starts with the first paint.
  Script only sets data-paused while off screen or while the tab is hidden; the hero no longer uses GSAP. The old start
  waited on four things in a row (idle callback, dynamic import, the first IntersectionObserver callback, then a paused
  timeline). It could not be reproduced in 12 fresh loads. Test: the playhead moves within 2s of load, at 375 and 1280,
  without scrolling.
- **Headline**: no word blur. The h1, kicker, lead and paste box paint at once. Only the hero picture and the studio
  window fade in (360ms, opacity).
- **GSAP**: loads only when #proof comes within 600px.
- **Main-thread hog**: the HowBand wave animated stroke-dashoffset forever, even off screen. It now uses scaleX, and its
  loops pause off screen (components/site/Wave.tsx). s-swap no longer blurs. Lighthouse now reports no non-composited
  animations.
- **Font**: a Bricolage subset, BricolageGrotesque-Latin.woff2, 77 KB instead of 205 KB (wght 540-720, wdth 100,
  opsz 18-96; recipe in SOURCE.txt). Pinning opsz would bring it to 41 KB but changes small headings: the owner decides.
- **FAQ**: back on native details/summary. The smooth open is ::details-content (CSS only, inside @supports). It works
  without JS, and a test covers that.
- **Typing mock-up**: posts still to come show as faint skeletons. The left column stretches and ends in a "moments" list
  (Written / Writing… / Next). The said-at quotes share one grid cell.
- **Studio logo**: components/Wordmark.tsx no longer draws a forest block. The ink logo shows in light mode and the
  reversed logo in dark (CSS on data-theme).
- **Lighthouse**:
  - Mobile, 3 runs: 87, 86, 84 (median 86). The 90 target is not met.
  - Desktop: 99 / 97. CLS 0.
  - Control: the plain /privacy page scores 82 with the same simulated LCP (3.6s), so the remaining gap is app-wide:
    Next/React framework JS, and on this machine Lighthouse's first paint is late even for a static page.
  - Tried and reverted for no measured gain: content-visibility on the lower sections, and Suspense islands.
- **Tests**: 257 unit, 81 browser.

### The brief (kept for reference)

The full brief is below so it survives a fresh chat. The approved prototypes are in the Design canvas
https://claude.ai/artifact/RKZL51zGowVs6dbWzSiiFA, on boards `HeroMotion`, `ProofScrub`, `TypingThread` and
`Micro`. Read them with the Artifact tool (`project/*.dc.html`).

**Skills to use:** gsap-skills (gsap-react, gsap-scrolltrigger, gsap-performance), frontend-design,
taste-skill, audit-suite (make-interfaces-feel-better, emil-design-engineering).

**References, for feel only (never copy their layouts):** stripe.com/payments/elements, linear.app,
perfectportal.co.uk, metamusic.ca. The owner also asked to look at how other sites animate, and to
"also improve the studio".

1. **Hero, "playhead pops posts"** (`components/site/HeroVisual.tsx`, currently CSS-only with a 10s loop):
   - The light playhead sweeps the waveform on a 7s linear loop.
   - At each lime chip the chip pulses (scale to about 1.28 and back, around 0.4s) and its post card rises
     (fade plus about 14px up, ease `cubic-bezier(.2,.8,.2,1)`).
   - All cards fade out just before the loop restarts.
   - Prototype keyframes: chip at rest until about 21%, peak at 25%, back by 31%. Card hidden until 24%, in by
     29%, held to 94%, out by 100%.
   - Chips keep TRUE sample timestamps. Use the moments nearest 25%, 55% and 80%: thread post 4 (2:44, 23%),
     the clip quote (6:50, 58%) and thread post 7 (9:00, 76%).
2. **Proof section, "drag the playhead"** (`components/landing/ProofDemo.tsx`, which today uses the custom
   slider in `SourceStrip`):
   - A real `<input type="range">`: arrow keys work, visible focus ring, accessible label, 44px touch height.
   - Bars left of the playhead are lime.
   - "You said, at m:ss" and the post it became swap with a fade and rise of about 0.45s on entering a new moment.
   - GSAP ScrollTrigger (scrub) advances the playhead as the section scrolls through the viewport, and dragging
     still works.
3. **Studio mock-up, "thread types itself"** (`components/site/HeroDemo.tsx`, the window under the hero):
   - On scroll into view, X thread posts type one at a time (about 2 characters every 28ms) with a blinking caret.
   - The "Said at" chip pops in when a post finishes, then a short pause before the next post.
   - Plays once per visit, with a small Replay button.
4. **Micro-interactions**, applied to the existing buttons, chips and FAQ, not as new decoration:
   - **Main CTA:** lifts 2px with a soft shadow on hover, scales to 0.97 on press, and its arrow nudges 4px.
   - **Copy buttons:** switch to "✓ Copied" and reset after 1.6s.
   - **Timestamp chips:** bounce in with slight overshoot, staggered about 140ms.
   - **FAQ** (`components/site/Faq.tsx`, today built on `<details>`):
     - Answers open with `grid-template-rows` 0fr to 1fr while the + rotates to ×.
     - Plan: a button and region accordion with `aria-expanded` and `aria-controls`, and the closed panel `inert`.
5. **"Improve the studio"**: bring the same feel to the studio. That means press states, copy feedback,
   chip bounce as posts stream in, and anything that reads unpolished. Report what was changed.

**Rules**
- **Loading:** GSAP and ScrollTrigger load only on the landing page, only on the client (dynamic import).
  No other new dependency; `gsap` is not installed yet.
- **What animates:** transform and opacity only (the FAQ height is the one exception).
- **Pausing:** loops pause off screen (IntersectionObserver) and when the tab is hidden.
- **Layout and first screen:** CLS stays under 0.1, and the headline and paste box are usable instantly.
- **Reduced motion:** show final states with no movement (no loops, no typing, static chips, FAQ opens
  instantly). Nothing may be hidden from screen readers or keyboard users.
- **Kept from earlier passes:** 44px tap targets, one h1 per page, AA contrast.
- **Phones:** check with Chrome's 4x CPU slowdown; if anything stutters, simplify it on small screens.

**Verify and report**
- **Checks:** lint, typecheck, unit and browser tests.
- **New browser tests:** reduced-motion final states, and the proof slider working by keyboard.
- **Landing JavaScript:** report it before and after. The "before", measured on the production build:
  - 375px: 11 scripts, 174.1 KB transferred, 543.0 KB uncompressed.
  - 1280px: 13 scripts, 242.9 KB transferred, 800.0 KB uncompressed.
- **Lighthouse:** Performance and Accessibility scores, mobile and desktop.
- **Recordings:** screenshot sequences or recordings of each animation at 375 and 1280, with file paths.
- Then stop and wait for approval.

## Still open from the design plan (`docs/DESIGN_PLAN.md`)

- **Phase 4 checks:** screenshots of login, share, legal, 404 and the error page at three widths, in both
  themes where they apply. The icons and share image were finished by the Krazelo brand install.
- **Phase 5, the final verification pass:**
  - a keyboard pass over the whole studio
  - a contrast check of every token pair in both themes
  - reduced motion, CLS, and font and image bytes
  - rewrite `DESIGN.md` as one system (it is marked superseded today)
  - record the numbers in `docs/DESIGN_PLAN.md`
- **Landing dark mode:** the owner said "not now, revisit after the last phase".

## Kept as "scriptmatrix" on purpose (internal identifiers)

Renaming any of these would lose data or touch billing, so they stay:
- localStorage keys `scriptmatrix_*` (saved posts, settings, theme)
- the `__scriptmatrix*` server cache names on `globalThis`
- the `SCRIPTMATRIX_MOCK` env name
- the calendar event UID
- the Stripe idempotency key and integration identifier
- the npm package name

User-visible text says Krazelo, through `PRODUCT_NAME` in `lib/site.ts`.

## How to run and check

- **Production build:** `npm run build && npm run start -- -p 3100`.
- **Browser tests:** `BASE=http://localhost:3100 npx playwright test`. The dev server is flaky under parallel load.
- **Other checks:** `npm test` (Vitest), `npm run lint`, `npx tsc --noEmit`.
- **Last known green (2026-10-29, motion pass):** 257 unit tests and 78 browser tests, plus lint and typecheck clean.
