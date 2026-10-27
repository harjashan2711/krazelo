# ScriptMatrix redesign plan

## Status (2026-10-27): phases 0 to 5 done, dark-first

Built as planned, with these differences from the plan: the studio kept Refine as a hover-revealed button rather than a "..." menu; the landing page is 5,646 px tall, not the 3,000 px aimed for (the original was 5,724 px), because the sections are visual rather than text, so it is shorter to read but not to scroll; fonts are Geist plus Bricolage Grotesque. Checks run: typecheck, lint, 36 unit tests, 15 browser tests and a production build all pass. Not yet done: a pass with the `impeccable` and `taste-skill` reviewers, and testing real sign-in and billing (still unverified, as before).

Written 2026-10-27. Basis: the site was run locally and driven with Playwright at 1440 px and 390 px, in light and dark, using the sample output, one real generation (a TED talk: done in 13 s) and one bad link. The design references are the 84 DESIGN.md files in `.claude/awesome-design-md-main`.

## Verdict

The engine works: generation is fast, nothing errored in the console, and the grounding features (timestamps, quote checks) are the real strength. The problem is presentation. The studio asks the user to read and decide too much, and the visuals look like a well-spaced wireframe: flat grey-green paper, thin borders around every block, no depth, no imagery, no moments of colour.

## Problems found

### Studio usability (the main complaint, "too complex")

1. **Three columns at once.** Settings rail + editor + preview. On a laptop each column is narrow and the eye has no clear home.
2. **Every post is shown twice.** The editor column and the "How the thread will look" column contain the same text side by side. That doubles the reading and is the single biggest source of clutter.
3. **Too many buttons per post.** Each thread post has *Said at*, undo, redo, Refine and Copy. Seven posts give 35 controls on one screen, plus Number posts, Copy thread, Regenerate, Copy all and Download.
4. **The input form stays on screen after the posts are done.** The rail keeps the link box, transcript link, a big "Write my posts" button and Voice settings while the user is editing results.
5. **Voice settings are a form, not a choice.** Four native `<select>`s, a text box and a checkbox in a narrow column. The jargon ("Direct & High-Signal Editorial", "Use a tone instead", "Name on previews") needs reading before use.
6. **Mobile puts results last.** At 390 px the user scrolls past the link box, the transcript link, the button, the whole voice form and the timeline before reaching the first post (around 1,000 px down). The five output tabs overflow and "Newsletter" is cut off.
7. **"Recent" is a tab inside the input rail.** History competes with the main task instead of living somewhere quiet.
8. **The empty studio repeats the landing page.** A big headline and paragraph, a list of two talks and a sample button. The input that matters is small and pushed to the left rail.

### Correctness and copy

9. **Contradictory messages for a bad link.** With a non-existent video ID the rail says "No captions found yet. Generating will transcribe the audio, which takes longer" and, below it, "Couldn't get captions or audio for this video." It never says the video may not exist. The error is in the 340 px rail while the main area still shows the welcome text.
10. **A "Try again" button shows while the first draft is still loading** ("Waiting for the model… Try again"). It reads as if something already failed.
11. **Placeholders leak into previews.** Previews show "Your Name @yourname" until the user finds the setting.
12. **Dev console warning:** `scroll-behavior: smooth` on `<html>` without `data-scroll-behavior="smooth"` (Next 16 wants the attribute so route changes don't animate the scroll).

### Landing page

13. **Too long and too wordy.** 5,700 px and eight sections, almost all paragraphs explaining mechanisms. A visitor has to read to understand what they get.
14. **The headline leads with the mechanism, not the result.** "Posts that trace back to the second you said them" is clever but asks a cold visitor to work. The result (one video becomes a week of posts) is never stated in big type.
15. **Nothing shows the finished output at a glance.** The hero shows a timeline; the actual posts appear small and grey further down.
16. **Visual sameness.** Every section is the same paper colour, the same bordered card, the same type scale. No section is memorable.

## Design direction

I compared the references and recommend **"Dark studio, lit stage"**, a mix of three of them:

| Take from | What |
|---|---|
| **Linear** (`linear.app`) | Near-black canvas, charcoal panels with hairline borders, one accent colour used only for actions and focus. Product UI shown in framed panels as the main imagery. |
| **Framer** (`framer`) | Big, tightly tracked display type, and soft colour "spotlight" gradients behind the hero and the output showcase. |
| **ElevenLabs** (`elevenlabs`) | Its calm light mode: off-white canvas, warm near-black ink, colour coming only from the soft gradient glows. Used for the light theme. |

What stays from the current identity, because it is the product's one recognisable idea: the **Source Strip** (the broadcast-style timeline with diamonds). It becomes the hero centrepiece, glowing on the dark canvas, with posts flying out of it.

Concretely:

- **Colour:** canvas `#08090b`, panels `#111316`, hairlines `#23262b`, ink `#f4f5f7`. One accent, a brighter cobalt-violet (around `#6d7cff`), plus the existing green/amber/red only for Verified/Paraphrased/Not found. Light theme on `#f6f6f4` with the same accent.
- **Type:** keep Bricolage Grotesque for display only (it has character), move UI text to Geist or Inter for a crisper app feel, keep Literata for reading quotes, JetBrains Mono for timestamps. Final choice decided against screenshots, not in advance.
- **Depth:** cards lift with a subtle inner highlight and shadow instead of a grey border everywhere. Gradient glow used in exactly three places: hero, output showcase, final CTA.
- **Motion:** posts type in, the playhead sweeps the timeline while drafting, tab changes slide. All of it off under `prefers-reduced-motion`.
- **Components:** replace native selects and hand-made buttons with shadcn components (Select, Popover, DropdownMenu, Sheet, Tooltip, Sonner toasts) so states and focus stay consistent.

**Decision for you:** dark-first (recommended, looks most "premium tool") or light-first (calmer, closer to Notion/Cal). Both themes will exist either way; this only decides which one the site opens in and which one the screenshots and marketing are tuned for.

## The new studio: one column, two states

**State 1, Start.** One centred command-style input, large, in the middle of the screen: "Paste a YouTube link or transcript". Underneath, three small chips: **Tone ▾ · Audience ▾ · Your voice ▾** (each a popover with plain-language options and a one-line example). Two "try a public talk" cards and "See a finished example" below that. Nothing else.

**State 2, Results.** The input collapses into a slim header strip: video title, Source Strip timeline, *New video* button. Below it:

- Output tabs (Thread, LinkedIn, Newsletter, Hooks, Clips) as a segmented control that scrolls cleanly on mobile.
- **One view per post, and it is the preview.** Posts render the way X or LinkedIn will show them and are editable in place on click. The separate editor column is removed.
- Per-post controls appear on hover or focus (on touch, a single "⋯" menu): Copy stays visible; Refine, undo and redo move into the menu. The timestamp chip stays because it is the product's proof.
- One sticky action bar: **Copy all · Download · Regenerate**.
- History moves to a left drawer opened from the header (and ⌘K), not a tab beside the input.
- Profile name and handle are asked once, inline, the first time a preview is shown ("Show your name on previews?"), instead of "Your Name @yourname".

On mobile, results come first after generation; settings live behind the chips.

## The new landing page (about half the length)

1. **Hero:** outcome headline (draft: "One video. A week of posts."), one-line subhead carrying the grounding promise, the link input, and the glowing Source Strip with a real thread card and LinkedIn card animating out of it.
2. **How it works in three steps:** paste, watch it write, copy. One line each, with small UI crops.
3. **Output showcase:** tabbed real-looking previews (X, LinkedIn, Newsletter) from the clearly labelled sample talk.
4. **Why you can trust it:** the three checks (timestamps, quote verification, machine-phrase flags) as three compact visual cards, not three essays.
5. **Pricing** (unchanged numbers, still marked as launch estimates), **short FAQ** (four questions), **final CTA**.

No invented customers, logos, ratings or numbers (PRODUCT.md rule).

## Phases

| # | Phase | Work | Done when |
|---|---|---|---|
| 0 | Safety net | `git init` and commit the current site as a baseline (Git is now installed). Save "before" screenshots. | A commit exists to roll back to. |
| 1 | Design system | New DESIGN.md tokens for the chosen direction, updated `globals.css`, fonts, shadcn components added. Quick-fix items 10–12 (loading "Try again", placeholder name, scroll warning). | Tokens render in both themes; contrast measured AA. |
| 2 | Studio rebuild | Start/Results states, merged editor+preview, hover actions, sticky action bar, history drawer, chip popovers for voice, mobile order. Fix the bad-link messages (item 9) and show errors in the main area. | Paste → posts → copy works with mouse, keyboard and touch; 390 px shows the first post without scrolling past settings. |
| 3 | Landing rebuild | Five-section page above, new hero, showcase. Login, pricing, privacy, terms, 404 restyled to match. | Page is under about 3,000 px at 1440 px wide and reads at a glance. |
| 4 | Motion and polish | Typing and timeline animation, transitions, reduced-motion, empty and error states, focus rings. | Reviewed with the `impeccable` and `taste-skill` passes; no flagged slop patterns left. |
| 5 | Verify | Update the 11 Playwright tests for the new structure, add tests for the two studio states and the bad link, run vitest, lint, typecheck, build. Screenshots at 1440 and 390, light and dark, compared with "before". | All checks pass and screenshots are shared with you for sign-off. |

Phases 1–3 are where most of the visible change is. Nothing in the backend (generation, Supabase, Stripe code) changes; this is a front-end rebuild on the existing hooks and API routes.

## How I'll work

- Skills: `impeccable` (critique and hierarchy), `taste-skill` (art direction and its screenshot look-and-fix loop), `emil-design-eng` (motion and polish details), `shadcn` (components), `playwright-cli` (driving the real site after every change).
- After each phase I screenshot both widths and both themes and fix what looks wrong before moving on.
