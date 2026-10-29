# Redesign v3: "Atelier"

Written 2026-10-28. The user did not like the printed-annual design and asked for a complete redesign, using references from styles.refero.design, then to execute without waiting for approval.

Supersedes the look in `docs/DESIGN_PLAN.md`. These still stand:
- the licence rules (Erode only for our own headings and copy; user and generated content in Geist);
- the light default with a dark toggle in the studio;
- the honesty rules (no invented customers, numbers or logos; the sample talk is labelled synthetic).

## References taken (styles.refero.design)

| Reference | What we take |
|---|---|
| **Cursor**, "warm parchment atelier" | Parchment canvas, bone cards, hairline borders before shadows, 4px corners, warm ink primary button, large product windows with a soft double shadow, alternating 50/50 feature rows, mono metadata |
| **Intercom**, "warm cream editorial" | Light-weight display serif (300–400) with tight tracking, editorial image strip, tabs marked by a 2px underline |
| **Perplexity**, "scholar's parchment" | The command bar: one big input as the hero's centrepiece |
| **Wise**, "deep moss with lime voltage" | Full-bleed deep forest bands with a lime accent, at most one lime element per section; lime is text only on forest |
| **Superhuman**, "golden hour editorial" | Product cards floating over a photographic band; a sticky header whose hairline fades in on scroll |
| **Perk**, "electric lime on parchment" | Lime as the single filled accent; no gradients on surfaces |

## Tokens (shared by the landing page and the studio)

| Token | Light | Dark (studio only) |
|---|---|---|
| paper (canvas) | `#f7f6f2` | `#0f1310` |
| surface (cards, editors) | `#fcfbf8` | `#161b17` |
| sage (bone: bands, fields, chips) | `#efede7` | `#1d231e` |
| line (hairline) | `#e0ddd5` | `#2a322b` |
| ink | `#1d1c18` | `#eef0e8` |
| muted | `#6b6962` | `#9ea69b` |
| forest (dark bands, strip ground) | `#10291c` | `#0a0e0b` |
| lime (proof, action on forest) | `#c4f06b` | `#c4f06b` |
| accent (links and receipts on light) | `#1f6b45` | `#c4f06b` |
| primary button | ink on paper | lime on forest-ink |

**Type**
- **Display:** Erode at 300–400, tracking -0.035em, leading 0.95–1.05.
- **Interface and user content:** Geist.
- **Metadata, timecodes and counters:** Geist Mono (new, via `next/font`, OFL).

**Shape and depth**
- Corners are 4px everywhere (8px on dialogs). Pills only for status dots.
- Hairlines first. The window shadow is used only on product windows; popovers get a pop shadow.

**Motion** follows emil-design-eng:
- `cubic-bezier(0.23, 1, 0.32, 1)`.
- 160ms press, 200–250ms UI, 600–900ms marketing entrances with a 60ms stagger.
- Transform and opacity only. Hover is gated to fine pointers, and reduced motion keeps fades and drops travel.

## Landing page, section by section

1. **Sticky nav.** Transparent at the top; parchment with a hairline after scrolling. Mark and Erode wordmark, centre links, "Sign in" ghost, "Open studio" ink button.
2. **Hero.**
   - Centred light-serif headline "One video. A week of posts." with words rising in a stagger.
   - One supporting line, then the command bar: link input with the ink "Write my posts" button, plus "paste a transcript" and "see the sample".
   - Below it, a large product window floating over a forest-duotone archival photo band. It holds a live demo that loops: the playhead moves along a lime Source Strip, the spoken line updates, and the matching post types itself out, cycling X → LinkedIn → Newsletter.
3. **Facts row.** Four true statements in mono labels (timestamps on every line; quotes checked word for word; five formats from one link; free to start, no card). No invented numbers.
4. **Feature rows** (alternating 50/50, text beside a window):
   1. Every post cites its second: the interactive ProofDemo, the page's live thing.
   2. Quotes checked word for word: verdicts computed by the real `verifyQuote`, ticking in one by one.
   3. Shaped for where it's posted: underlined tabs switching between the real X, LinkedIn and newsletter previews.
5. **Forest band: how it works.** Three steps. An animated graphic shows speech-wave bars collapsing into lines of text, in lime on forest.
6. **Editorial strip.** A statement in Erode ("Writing down what was said is an old craft.") above a strip of the four credited archival pictures in duotone.
7. **Pricing.** Three plans from `lib/plans.ts`. Creator sits on a forest card with a lime CTA. The honest note stays ("Paid plans are not open yet …").
8. **FAQ.** Two columns of `<details>` with a smooth open.
9. **Closing forest band.** A large lime-on-forest Erode headline with the command bar again.
10. **Footer.** Ink ground, link columns, picture credits, a large outlined wordmark.

## Rest of the product

- **Studio:** follows automatically through the token values: parchment, 4px corners, forest Source Strip with lime bars, mono timecodes, the Erode heading at 400. The studio header gets the new nav look.
- **Login, share, legal, 404:** `SiteChrome` uses the same nav and footer as the landing page.

## Files

- **New:** `components/site/*` (Nav, Hero, HeroDemo, Facts, Features, HowBand, Strip, Pricing, Faq, CloseBand, Footer, CommandBar, Window, site.css).
- **Removed:** `components/print/*` (the printed annual).
- **Kept:** `ProofDemo`, `PlanCta`, previews, fixtures, and every API, prompt and piece of generation logic untouched.

## Checks before reporting

- tsc, lint, the unit tests and the full Playwright suite pass on a production build (landing tests still find the h1, the slider, the link input, the error, the pricing note and "Start free").
- Screenshots of the landing at 375, 768 and 1280, and of the studio in light and dark, are reviewed.
- No horizontal overflow; CLS stays under 0.1; reduced motion is checked.

## Results (2026-10-28, uncommitted)

**Built as planned:** `components/site/*` replaces `components/print/*` and `components/Logo.tsx`. `SiteChrome` now renders the new nav and footer.

**Tokens:** the new values in `app/globals.css` restyle the studio in both themes. Geist Mono is added through `next/font`.

**Checks:**
- tsc and lint clean; 257 unit tests and 44 Playwright tests pass on the production build.
- No element past the viewport while scrolling the landing at 375, 768 or 1280.
- CLS 0 (1280) and 0.008 (375).
- Reduced motion shows the hero post in full with no typing.
- Screenshots of the landing at 375, 768 and 1280, the studio start and results in light and dark, the studio at 375, and login were all reviewed.

**Fixed during review:**
- Stacked grids overflowing on phones (`minmax(0,1fr)`).
- Hero demo bars too thin (downsampled to 64).
- Hero window hidden below the fold (tighter hero).
- "Opens soon" on the featured plan looked like a button (now a quiet note).

**Not done:** the Open Graph image and icon still use the old look.
