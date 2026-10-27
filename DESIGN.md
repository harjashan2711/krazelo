---
name: ScriptMatrix
description: Signal to Print. Mineral paper, a broadcast-slate Source Strip and one cobalt voice, in light and dark.
colors:
  paper: "#edefea"
  surface: "#f7f8f5"
  sage: "#d9dfd6"
  ink: "#1a1c1b"
  muted: "#4e5551"
  line: "#c6cec3"
  accent: "#2e4fd8"
  on-accent: "#ffffff"
  accent-soft: "#dfe5fb"
  studio: "#0f1f26"
  studio-bar: "#8fa6ad"
  studio-bar-dim: "#3a5560"
  on-studio: "#edefea"
  live: "#a82a17"
  ok: "#1b6349"
  ok-soft: "#d5ebe1"
  warn: "#8f4b0a"
  warn-soft: "#f3e3cc"
  paper-dark: "#0b161b"
  surface-dark: "#12232a"
  sage-dark: "#1b323b"
  ink-dark: "#e9ece6"
  muted-dark: "#a3b1ab"
  line-dark: "#2b434c"
  accent-dark: "#8ba2ff"
  on-accent-dark: "#0b161b"
  accent-soft-dark: "#1c2a5a"
  studio-dark: "#060e12"
  studio-bar-dark: "#9db3ba"
  studio-bar-dim-dark: "#2f4852"
  on-studio-dark: "#e9ece6"
  live-dark: "#ff7d66"
  ok-dark: "#62c9a0"
  ok-soft-dark: "#123629"
  warn-dark: "#e6a95f"
  warn-soft-dark: "#3a280f"
typography:
  display:
    fontFamily: "Bricolage Grotesque, system-ui, -apple-system, sans-serif"
    fontSize: "clamp(2.6rem, 6.3vw, 4.9rem)"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.028em"
    fontVariation: "'opsz' 96, 'wdth' 105"
  heading:
    fontFamily: "Bricolage Grotesque, system-ui, -apple-system, sans-serif"
    fontSize: "below 3rem"
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: "-0.02em"
    fontVariation: "'opsz' 48, 'wdth' 100"
  body:
    fontFamily: "Bricolage Grotesque, system-ui, -apple-system, sans-serif"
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
  control: "6px"
  surface: "12px"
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
  button-primary-disabled:
    backgroundColor: "{colors.sage}"
    textColor: "{colors.muted}"
  button-ink:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.control}"
    height: "36px"
    padding: "0 14px"
  button-outline:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "36px"
    padding: "0 14px"
  button-quiet:
    textColor: "{colors.muted}"
    rounded: "{rounded.control}"
    height: "32px"
    padding: "0 10px"
  button-danger:
    textColor: "{colors.live}"
    rounded: "{rounded.control}"
  source-strip:
    backgroundColor: "{colors.studio}"
    rounded: "{rounded.surface}"
    height: "96px"
  post-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.surface}"
    padding: "16px"
  timecode-receipt:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.accent}"
    rounded: "{rounded.pill}"
    padding: "2px 8px"
  badge-verified:
    backgroundColor: "{colors.ok-soft}"
    textColor: "{colors.ok}"
    rounded: "{rounded.pill}"
  badge-paraphrased:
    backgroundColor: "{colors.warn-soft}"
    textColor: "{colors.warn}"
    rounded: "{rounded.pill}"
  input-field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "48px"
    padding: "0 16px"
---

# Design System: ScriptMatrix

## Overview

**Creative North Star: "Signal to Print"**

ScriptMatrix turns spoken broadcast signal into written editorial authority. The one memorable object is the **Source Strip**: a deep broadcast-slate timeline of speech-density bars, with diamond pins for posts and clip moments and a cobalt playhead you can drag. Everything around it is quiet, high-contrast mineral paper, and the cobalt accent is the single voice that connects a sentence on the page to the second it was spoken.

The system has two themes built from one set of variables. Light is mineral paper (`#edefea`) with ink on it. Dark swaps the same variables to a deep slate ground with paper-colored text and a lightened cobalt. The Source Strip is slate in both themes, so it reads as a monitor sitting in the page rather than a themed panel. Components never branch on theme; they reference variables and the swap happens at `:root[data-theme="dark"]`.

The tone is editorial and unhurried. Type does the structural work (a heavy, tightly tracked display voice, a book serif for post copy, mono for numbers only). Depth is mostly tonal and hairline; shadows appear only on things that are raised or floating. Platform previews are neutral cards with no platform branding.

**Key Characteristics:**
- One accent (cobalt) used for pins, playhead, timecode receipts, links, focus, selection and the caret.
- Slate Source Strip identical in both themes; paper and surface flip.
- Two display styles: `.display` for the hero, `.heading` for everything below about 3rem.
- Sentence case everywhere; mono restricted to timecodes, counters and timers.
- Two authored motions only: a settle-in entrance and the writing caret (plus the strip's rise and the live pulse as state indicators).
- Neutral, unbranded platform previews (X post, LinkedIn with a see-more fold, newsletter).

## Colors

A mineral-paper neutral family, a broadcast-slate monitor, one cobalt accent, and three status hues that appear only when something needs saying. Values below are the light theme; the dark counterparts are in the frontmatter as `*-dark` and in the table.

### Primary
- **Cobalt Signal** (`#2e4fd8` light, `#8ba2ff` dark): timecode receipts, thread-post pins, the playhead, links, focus rings, text selection, caret, the primary button fill. Text on it is `on-accent` (`#ffffff` light, `#0b161b` dark). Measured contrast on paper: 5.62:1 light, 7.61:1 dark.
- **Cobalt Wash** (`#dfe5fb` light, `#1c2a5a` dark): the soft fill behind timecode receipts.

### Neutral
- **Mineral Paper** (`#edefea` light, `#0b161b` dark): page ground. Browser theme-color matches it.
- **Manuscript Surface** (`#f7f8f5` light, `#12232a` dark): post cards, inputs, selected tabs, the thing you read or type into.
- **Sage Track** (`#d9dfd6` light, `#1b323b` dark): secondary surface, tab rails, hover fill, disabled button, inactive track.
- **Press Ink** (`#1a1c1b` light, `#e9ece6` dark): body and headlines. Measured on surface: 16.07:1 in light.
- **Quiet Metadata** (`#4e5551` light, `#a3b1ab` dark): secondary text, labels, placeholders. Measured on paper: 6.61:1 light, 8.24:1 dark.
- **Hairline** (`#c6cec3` light, `#2b434c` dark): every border and divider; also the scrollbar thumb.

### Broadcast Slate (Source Strip, plus avatar chips)
- **Studio Slate** (`#0f1f26` light, `#060e12` dark): the strip ground and the avatar chip.
- **Strip Bar** (`#8fa6ad` light, `#9db3ba` dark): density bars before the playhead.
- **Strip Bar Dim** (`#3a5560` light, `#2f4852` dark): bars after the playhead.
- **On Studio** (`#edefea` light, `#e9ece6` dark): clip-moment pins and text on slate.

### Status
- **Live Red** (`#a82a17` light, `#ff7d66` dark): generation pulse, errors, over-limit counters, the "Not found" verdict. Measured on paper: 6.03:1 in light. The earlier `#d83a22` measured 3.99:1 on paper and failed AA, which is why it was replaced.
- **Verified Green** (`#1b6349` light, `#62c9a0` dark) on **Verified Wash** (`#d5ebe1` / `#123629`).
- **Paraphrase Amber** (`#8f4b0a` light, `#e6a95f` dark) on **Amber Wash** (`#f3e3cc` / `#3a280f`). Also the "sounds machine-made" strip in the editor.

### Named Rules
**The One Voice Rule.** Cobalt is the only accent. It marks a connection to the source (pin, playhead, receipt, link) or an interaction (focus, selection, caret). If a decoration is cobalt for its own sake, remove it.

**The Slate Stays Slate Rule.** The Source Strip and its bars use the studio tokens in both themes. Never theme the strip toward paper.

**The Status Is Earned Rule.** Live red, green and amber appear only when they report a state: generating, failed, verified, paraphrased. Never use them as decoration or brand color.

**The Measured Contrast Rule.** Text pairs have been measured: muted-on-paper 6.61:1, accent-on-paper 5.62:1, ink-on-surface 16.07:1, live-on-paper 6.03:1 (light); muted-on-paper 8.24:1, accent-on-paper 7.61:1 (dark). A new text color must meet AA on the surface it sits on before it is added.

## Typography

**Display and UI Font:** Bricolage Grotesque (variable, `opsz` and `wdth` axes, with system-ui fallback)
**Reading Font:** Literata (normal and italic, with Georgia fallback)
**Mono Font:** JetBrains Mono (400, 500, with ui-monospace fallback)

**Character:** A characterful grotesque with optical-size control carries the interface and the headlines; a warm book serif carries the posts people will publish; mono appears only where the content is a number.

### Hierarchy
- **Display** (`.display`, 700, `clamp(2.6rem, 6.3vw, 4.9rem)`, line-height 1, tracking -0.028em, `opsz 96`, `wdth 105`): the landing hero only, at 3rem and above.
- **Heading** (`.heading`, 700, below about 3rem, line-height 1.08, tracking -0.02em, `opsz 48`, `wdth 100`): section titles and any display-voice type under 3rem. Same voice as Display with more room.
- **Body** (400, 0.9375rem, line-height 1.55): UI text, X posts, descriptions. Lead paragraphs go to `text-lg` in muted.
- **Reading** (`.reading`, Literata, line-height 1.62, `max-width: 66ch`, around 1.0625rem for quotes): LinkedIn essays, newsletter body, blockquotes, the transcript line in the hero proof.
- **Label** (JetBrains Mono, 0.75rem, tabular numerals): timecodes (`12:41`), character counters (`214/280`), retry timers, strip endpoints.

`h1`-`h3` use `text-wrap: balance`; paragraphs, blockquotes and list items use `text-wrap: pretty`.

### Named Rules
**The Two Display Styles Rule.** `.display` is for the hero; `.heading` is for everything smaller. Do not apply `.display` tracking to text under about 3rem or it cramps.

**The Numbers Only Rule.** Mono is for numbers. Never set words, tags or decorative labels in mono.

**The Sentence Case Rule.** Sentence case everywhere. No tracked-out all-caps labels, no eyebrows above headings.

## Layout

Content sits in a centered container with consistent horizontal padding (`px-4 sm:px-6 lg:px-8`). The landing page and its chrome use a `1240px` max width; the studio workbench uses `1480px` with a three-column grid at wide sizes (`320px` rail, flexible center, `380px` preview column) that collapses to a rail plus center, then a single column. Landing sections are left-aligned and breathe with `py-20`.

Spacing follows a 4px base: 4, 8, 12, 16, 24, 32, 48. The first viewport of the landing page is the model for primary-action placement: headline, then the link field and primary button at the same left edge, then a full-width Source Strip with linked transcript and post panes under it. Primary actions sit above the fold. Layouts hold at 375px; the hero field stacks above its button and the strip keeps its height.

## Elevation & Depth

Mostly flat and tonal. Hierarchy comes from the paper / surface / sage step, hairline borders, and the slate strip. Shadows are reserved for things that are raised above their neighbors.

### Shadow Vocabulary
- **Raised** (`box-shadow: 0 1px 2px rgb(15 31 38 / 0.06), 0 12px 28px -14px rgb(15 31 38 / 0.28)`; dark: `0 1px 2px rgb(0 0 0 / 0.4), 0 12px 28px -14px rgb(0 0 0 / 0.7)`): the selected segment in a tab rail or toggle.
- **Pop** (`box-shadow: 0 2px 4px rgb(15 31 38 / 0.08), 0 24px 48px -20px rgb(15 31 38 / 0.38)`; dark: `0 2px 4px rgb(0 0 0 / 0.45), 0 24px 48px -20px rgb(0 0 0 / 0.85)`): the account menu and the toast.
- **Playhead halo** (`0 0 0 2px var(--studio)`): a slate ring that separates the playhead and pins from the bars.

### Named Rules
**The Soft Shadow Only Rule.** Shadows are soft, offset downward, slate-tinted, and used on raised or floating elements. Never a hard offset shadow, and never a shadow on a resting card.

## Shapes

Concentric, small radii. Outer surfaces (cards, the strip, panels) use `12px`. Controls (buttons, inputs, textareas, chips nested in a surface) use `6px`. Timecode receipts and verdict badges are `9999px` pills. Bars on the strip are `1px`. Borders are one hairline in `line`; focus draws a `2px` cobalt outline with `2px` offset. Pins are diamonds (a square rotated 45 degrees, `10px`), not circles or flags.

## Components

### Buttons
- **Shape:** `6px` radius, weight 500. Sizes: sm 32px, md 36px, lg 48px, plus square icon sizes 32px and 36px.
- **Primary:** cobalt fill, `on-accent` text, hover brightens. Disabled becomes sage fill with muted text at full opacity so it reads as inactive, not as a washed-out blue. Used once per view for the main action ("Write my posts").
- **Ink:** ink fill with paper text, for the confirm action inside a form ("Rewrite").
- **Outline:** surface fill, hairline border, hover to sage. The default.
- **Ghost / Quiet:** no fill; quiet is muted text that goes to ink on hover. Used for toolbar actions (undo, redo, refine, copy).
- **Danger:** live-red text with a faint red wash on hover.
- **Press:** every button moves down `1px` on pointer-down. Focus is the global cobalt ring. Buttons carry text; no trailing arrows.

### Source Strip (signature)
A slate rounded-surface bar, `96px` tall by default (taller in the hero, 112 to 128px), holding **160 density buckets** of word density as bars (the idle placeholder state shows 120 faint bars before data arrives). Bars before the playhead are Strip Bar; after it, Strip Bar Dim. On first render they rise from the baseline (`strip-rise`, 620ms). While generating with no data yet, the placeholder bars pulse.
- **Pins:** diamonds above the bars. Cobalt for thread posts, paper-white (`on-studio`) for clip moments, each ringed in slate. They are buttons with a time-stamped label and select their moment on click.
- **Playhead:** a `2px` cobalt line with a round cobalt knob and a slate halo. Dragging scrubs; the strip becomes an ARIA slider (arrows move 5s, Shift+arrows 30s, Home and End jump) with `cursor: ew-resize`.
- **Footer:** mono tabular `0:00`, current timecode in ink, and the total duration.

### Post cards and previews
Neutral cards (`surface`, hairline border, `12px`) with an initials avatar in slate and no platform branding.
- **X post:** name and handle, post text, a timecode receipt ("Said at 2:14", cobalt on cobalt wash, pill) and a mono character counter that turns live red over 280.
- **LinkedIn:** header with name and headline, text cut at the mobile fold without splitting a word, a muted "see more" link, and a mono note of how many characters show before the fold.
- **Newsletter:** a sage-tinted subject bar over a Literata body.

### Verification badges
Pill badges, one per quote: **Verified** (ok on ok-soft), **Paraphrased** (warn on warn-soft), **Not found** (live on a 15% live wash). A Not found quote also gets a plain line in live red saying not to post it as a quote.

### Editable block
A surface card with a header, quiet icon actions, an auto-growing borderless textarea, and an optional meter. While text is still arriving, it carries the **writing caret**: a `2px` cobalt bar blinking at the end of the text. A machine-sounding phrase flags a strip of amber wash below the text with a one-click "Rewrite it". Refine opens outline chips and a custom-instruction field.

### Inputs / Fields
Surface (or paper, when nested in a card) fill, hairline border, `6px` radius, `48px` tall in the hero and `36px` in tools. Placeholder in muted. Focus shifts the border to cobalt and shows the global ring; the caret is cobalt. Errors appear as a sentence in live red under the field with `role="alert"`.

### Tabs and toggles
A sage rail (`12px`, `4px` padding) holding segments; the selected segment is surface with Raised shadow, the others are muted text that goes to ink on hover.

### Landing proof panes
Two linked panes under the hero strip: the spoken line on surface (Literata) and the post it produced on sage, joined by a hairline cobalt leader and a cobalt timecode pill. Changed text settles in.

### Browser surfaces
Selection is cobalt with `on-accent` text, carets are cobalt, scrollbars are thin with a hairline thumb, `color-scheme` follows the theme, and the theme is set before first paint from storage or the system preference so it never flashes.

## Motion

Two authored motions plus state indicators, all on `cubic-bezier(0.22, 1, 0.36, 1)` where eased:
- **Settle-in** (`320ms`, 6px up and fade in): any element that resolves, such as a new quote or post pane.
- **Writing caret** (blinking cobalt bar, 1s, stepped): text still being generated.
- State only: strip bars rising (620ms), the live pulse (1.4s) while a run has no data yet, and button press (`90ms` transform, `140ms` color).

Under `prefers-reduced-motion: reduce`, animation and transition durations collapse to near zero, settle-in and the strip rise are removed, the caret stops blinking, smooth scroll is off, and the hero's intro playhead sweep is skipped.

## Do's and Don'ts

### Do:
- **Do** reference the variables (`var(--paper)`, `bg-surface`, `text-accent`) so dark theme is a swap, not a rewrite.
- **Do** keep the Source Strip slate and diamond-pinned in both themes.
- **Do** use `.display` for the hero and `.heading` for anything below about 3rem.
- **Do** use cobalt only for source connections and interaction states.
- **Do** put numbers in mono with tabular figures and posts in Literata at 66ch or less.
- **Do** show honest state: writing caret, real stage names, and verdict badges with a plain sentence.
- **Do** keep platform previews neutral and character-accurate.

### Don't:
- **Don't** add eyebrow labels, kickers, or tracked all-caps text.
- **Don't** use gradient text or gradient fills as decoration.
- **Don't** use hard offset shadows or put a shadow on a resting card.
- **Don't** build structure from grids of identical icon cards.
- **Don't** add arrows to buttons or links.
- **Don't** invent scores, ratings, customer counts or logos.
- **Don't** show skeletons when nothing is generating.
- **Don't** use red, green or amber as decoration.
- **Don't** use platform logos or brand colors in previews.
