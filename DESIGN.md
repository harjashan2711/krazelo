---
name: ScriptMatrix
description: Lit stage. A near-black canvas, one indigo voice, coloured light behind the moments that matter, and the Source Strip as the signature object. Dark is the default; light is the override.
colors:
  paper: "#07080b"
  surface: "#101216"
  sage: "#171a20"
  ink: "#f3f4f7"
  muted: "#9ba2ae"
  line: "#242831"
  accent: "#8c9aff"
  on-accent: "#0a0c18"
  accent-soft: "#1a1f40"
  studio: "#0b0d12"
  studio-bar: "#8795f5"
  studio-bar-dim: "#353b66"
  on-studio: "#f3f4f7"
  live: "#ff8a76"
  ok: "#5fd6a4"
  ok-soft: "#0f2b21"
  warn: "#f0b45f"
  warn-soft: "#2d2211"
  glow-1: "#5b6bff"
  glow-2: "#a45bff"
  glow-3: "#2ec5ff"
  paper-light: "#f5f5f2"
  surface-light: "#ffffff"
  sage-light: "#eeeeea"
  ink-light: "#0d0e12"
  muted-light: "#565c67"
  line-light: "#e0e1de"
  accent-light: "#4651d8"
  on-accent-light: "#ffffff"
  accent-soft-light: "#e8eaff"
  studio-light: "#0d0f15"
  studio-bar-light: "#8a97f0"
  studio-bar-dim-light: "#383e66"
  live-light: "#b3321f"
  ok-light: "#17694a"
  ok-soft-light: "#daf0e5"
  warn-light: "#8a4a08"
  warn-soft-light: "#f6e7cf"
typography:
  display:
    fontFamily: "Bricolage Grotesque, Geist, system-ui, sans-serif"
    fontSize: "clamp(3.25rem, 9vw, 7rem) hero, clamp(2.25rem, 5vw, 4rem) sections"
    fontWeight: 700
    lineHeight: 0.98
    letterSpacing: "-0.032em"
    fontVariation: "'opsz' 96, 'wdth' 100"
  heading:
    fontFamily: "Bricolage Grotesque, Geist, system-ui, sans-serif"
    fontSize: "below 3rem"
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: "-0.022em"
    fontVariation: "'opsz' 48, 'wdth' 100"
  body:
    fontFamily: "Geist, system-ui, -apple-system, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.55
  reading:
    fontFamily: "Literata, Georgia, serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.62
  label:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "tabular-nums"
rounded:
  control: "10px"
  surface: "16px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  xxl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.control}"
    height: "48px"
    padding: "0 24px"
  button-ink:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.control}"
    height: "36px"
  button-outline:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "36px"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.surface}"
    padding: "16px"
  source-strip:
    backgroundColor: "{colors.studio}"
    rounded: "{rounded.surface}"
    height: "64px to 128px"
  timecode-receipt:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.accent}"
    rounded: "{rounded.pill}"
    padding: "2px 8px"
  style-chip:
    backgroundColor: "{colors.sage}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    height: "36px"
---

# Design System: ScriptMatrix

## Overview

**Creative North Star: "Lit Stage"**

The product turns spoken words into written posts, and every post can point back to the second it was said. The interface is a dark stage with one thing lit: the **Source Strip**, a timeline of speech-density bars with diamond pins for posts and clip moments and a white playhead you drag. Everything else is quiet near-black panels with hairline borders, one indigo accent, and a little coloured light (an indigo, violet and cyan glow) behind the three places that deserve attention: the landing hero, the sample showcase and the studio's start screen.

Dark is the default theme because it is the one the product is tuned for; a saved choice of light overrides it. Both themes come from the same variables in `app/globals.css`, so components never branch on theme. The Source Strip stays near-black in both.

The tone is confident and spare. Large, tightly tracked display type carries the page; body text is a neutral sans; post copy that people will publish (LinkedIn, newsletter, quotes) is set in a book serif; mono is only for numbers.

**Key Characteristics:**
- One accent (indigo) for actions, links, pins, timecode receipts, focus, selection and the caret.
- Depth from a faint top sheen and a soft shadow on `.card`, not from heavy borders.
- Coloured glow (`.aurora`) in exactly three places. Nowhere else.
- Two display styles: `.display` (hero and section titles) and `.heading` (smaller).
- Sentence case. Mono for numbers only.
- Posts are edited in place, shaped like the platform they go to (avatar, name, handle, counter, fold).

## Colors

Token names are stable across themes. Dark values are the default; light values are under `:root[data-theme="light"]`.

### Primary
- **Indigo** (`#8c9aff` dark, `#4651d8` light): primary buttons, links, pins, playhead glow, timecode receipts, focus ring, selection. Text on it is `on-accent` (`#0a0c18` dark, `#ffffff` light). Measured: on-accent on accent 7.58:1 dark, 6.12:1 light; accent on paper 7.80:1 dark, 5.61:1 light.
- **Indigo Wash** (`#1a1f40` dark, `#e8eaff` light): fill behind timecode receipts and the thesis block.

### Neutral
- **Paper** (`#07080b` / `#f5f5f2`): page ground.
- **Surface** (`#101216` / `#ffffff`): cards, popovers, the sheet.
- **Sage** (`#171a20` / `#eeeeea`): hover fill, tab rails, chips, disabled button.
- **Ink** (`#f3f4f7` / `#0d0e12`): headlines and body. Measured on surface 17.05:1 dark, 19.29:1 light.
- **Muted** (`#9ba2ae` / `#565c67`): secondary text and placeholders. Measured on surface 7.30:1 dark, 6.73:1 light; on sage 6.78:1 and 5.78:1.
- **Line** (`#242831` / `#e0e1de`): every border and divider.

### Source Strip
- **Studio** (`#0b0d12` / `#0d0f15`): the strip ground, near-black in both themes.
- **Strip Bar** (`#8795f5` / `#8a97f0`): bars before the playhead. 7.08:1 on studio.
- **Strip Bar Dim** (`#353b66` / `#383e66`): bars after the playhead. Decorative, so it is not held to a text contrast ratio.
- **On Studio** (`#f3f4f7`): playhead, clip pins and text on the strip.

### Status
Used only when something is reporting a state.
- **Live** (`#ff8a76` / `#b3321f`): generating, errors, over-limit counters, "Not found". 8.17:1 dark, 6.19:1 light on surface.
- **Verified** (`#5fd6a4` on `#0f2b21` / `#17694a` on `#daf0e5`): 8.39:1 and 5.57:1.
- **Paraphrased and machine-made** (`#f0b45f` on `#2d2211` / `#8a4a08` on `#f6e7cf`): 8.45:1 and 5.63:1.

### Glow
`glow-1` indigo `#5b6bff`, `glow-2` violet `#a45bff`, `glow-3` cyan `#2ec5ff`. Only ever as the blurred `.aurora` field, at 0.5 opacity in dark and 0.32 in light.

### Named Rules
**The One Voice Rule.** Indigo is the only accent. It marks an action, a connection to the source, or focus. Violet and cyan appear only inside glows and the one gradient headline phrase.

**The Status Is Earned Rule.** Red, green and amber appear only to report a state.

**The Measured Contrast Rule.** Every text pair above was measured, not estimated. A new text colour must reach 4.5:1 (3:1 for large text) on the surface it sits on before it is added.

## Typography

- **Display and headings:** Bricolage Grotesque (variable, `opsz` and `wdth`).
- **UI and body:** Geist.
- **Reading:** Literata, for LinkedIn, newsletter, quotes and the transcript line.
- **Numbers:** JetBrains Mono, tabular, for timecodes, counters and strip endpoints.

### Hierarchy
- **Display** (`.display`, 700, hero up to 7rem, sections `clamp(2.25rem, 5vw, 4rem)`, line-height 0.98, tracking -0.032em). The hero headline uses `.text-fade` (lit from above) with one phrase in `.text-accent-grad`.
- **Heading** (`.heading`, below 3rem, line-height 1.08, tracking -0.022em).
- **Body** (0.9375rem, 1.55). Lead paragraphs go to `text-lg` or `text-xl` in muted.
- **Reading** (`.reading`, Literata, 1.62, max 66ch).
- **Label** (mono, 0.75rem).

Small section labels ("How it works", "Pricing") are sentence-case, accent-coloured, 0.875rem. There are no tracked-out all-caps labels.

## Layout

Content containers are `max-w-[1180px]` on the landing page and its chrome, `max-w-[860px]` for the studio results, and `max-w-[760px]` for the studio start screen. Section rhythm on the landing page is `py-20`. Spacing is on a 4px base.

The studio is one column in two states:
- **Start:** a centred heading, one large input card (link or transcript, with Tone, For and Voice as three chips under the input), two public talks to try, and a sample.
- **Results:** a source card (title, strip, "New video" or "Stop"), a tab row (X thread, LinkedIn, Newsletter, Hooks, Clips), then the posts, one card each. A floating pill holds Copy all and Download. History lives in a side sheet.

Holds at 375px: the input and button stack, avatars on posts are hidden to give the text the full width, and the tab row scrolls with a fade.

## Elevation & Depth

- **Card** (`.card`): `surface` with a faint white sheen at the top (dark only), a 1px hairline, and the raised shadow. `.card-interactive` lifts 2px and tints its border toward indigo on hover.
- **Glass** (`.glass`): translucent paper with a 14px blur, for the sticky headers, the action pill and toasts.
- **Pop shadow:** popovers, the floating action pill, the sheet.
- **Primary button glow** (`.btn-glow`): a lit gradient with a soft indigo shadow.

Component classes (`card`, `glass`, `btn-glow`, `aurora`, `grid-fade`) live in `@layer components` so any Tailwind utility can override them.

## Shapes

Control radius 10px, surface radius 16px, pills 9999px. Pins are diamonds. Focus draws a 2px indigo outline with a 2px offset; inputs also glow with a soft 4px indigo ring.

## Components

- **Buttons:** primary (lit indigo), ink (white pill in dark), outline, ghost, quiet, danger. Sizes sm 32, md 36, lg 48. Pressed state scales to 0.97.
- **Source Strip:** the signature object. Near-black, bordered, bars before the playhead in Strip Bar and after in Strip Bar Dim. Diamond pins: indigo for thread posts, white for clips. A white playhead with a soft indigo halo. It is an ARIA slider when scrubbable (arrows 5s, Shift+arrows 30s, Home, End).
- **Post card (`EditableBlock`):** one card per post, edited in place. It shows the avatar, name, handle, `n/total`, and a "Said at" receipt. Copy is always visible; Refine appears on hover or focus where there is a pointer and is always visible on touch; undo and redo appear only after a rewrite. Clicking the receipt opens the sentence that was said under the post, with a link to hear it.
- **Style chips:** Tone, For and Voice, each opening a popover with plain-language options and a one-line hint.
- **History sheet:** a right-side panel opened from the header.
- **Verification badges:** Verified, Paraphrased, Not found, as pills.
- **Skeleton:** soft bars with a slow light sweep (`.shimmer`) while a section waits.

## Motion

Entrances use `.settle` and `.rise` (a short upward fade, 420 to 700ms, `cubic-bezier(0.22, 1, 0.36, 1)`, staggered with `--i` on the hero and start screen). The writing caret blinks while text arrives, the strip bars rise once, and live states pulse. Nothing animates `all`. With `prefers-reduced-motion`, every animation and transition collapses to near-zero and the entrance classes show their final state.

## Do's and Don'ts

- Do keep the glow to the hero, the showcase and the studio start screen.
- Do show each post once, in the shape of the platform it goes to.
- Do keep Copy visible and everything else on demand.
- Don't add a second accent colour, or use status colours as decoration.
- Don't invent customer counts, logos, ratings or speed claims. The sample talk is labelled synthetic.
- Don't put words in mono, or add all-caps labels.

## Landing page: "The printed annual" (2026-10-28)

The landing page (`app/page.tsx`, `components/print/`) is deliberately a separate system from Lit Stage. It was dealt by taste-skill (direction `editorial-report`, seed 310690689; full sheet in `docs/landing-direction-sheet.md`) and built under Impeccable's rules. Everything is scoped under `.pr` in `components/print/print.css`, so the studio, login and legal pages keep Lit Stage.

- **Idea:** the transcript becomes the printed page. A strict axis at 42% of the width; headings start on it; side notes in the zone to its left.
- **Palette:** white `#fff`, grey `#f3f3f3`, ink `#232323`, mint `#a1ffcb` (fills and the action only, never text).
- **Type:** Erode only (Fontshare link in `app/page.tsx`), five sizes. The product fragments (`data-ui`) keep their own components but their font variables are remapped to Erode inside `.pr`.
- **No** gradients, glow, shadows at rest, mono, eyebrows, index numbers, hairlines, glass or rounded corners on this page. Square corners are set through `--radius-*: 0` in `.pr`.
- **Pictures:** four archival pictures and one clip, credited in the footer. `public/landing/credits.json` has the sources.
- **Redraws:** pricing uses `pricing-large-typographic-table` (three plans cannot sit in two fields); footer is mint, not inverted ink, so it reads apart from the ink close above it.
- **Motion:** masked headline on load; scroll-driven entrances and chapter growth are CSS only (`animation-timeline: view()`), so nothing stays hidden if scripting fails.
