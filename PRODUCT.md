# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js 16 (App Router, Cache Components), React 19, Tailwind 4, shadcn/ui (base-nova), Vercel AI SDK with Gemini. Supabase (auth, database) and Stripe (monthly subscriptions) are planned, see PLAN.md. Confirmed by the user on 2026-10-26: Next.js + Supabase; the rest delegated to the developer.

## Users

Inferred, not interviewed (the user delegated product decisions to the developer): people who publish ideas in writing and already have spoken source material. Founders, engineers, marketers and creators who give talks, run podcasts or post long YouTube videos, and want X threads, LinkedIn posts and newsletters from them without losing their own voice. They are usually in the middle of a publishing week, on a laptop, with a video link in hand and a few minutes to spare.

## Product Purpose

Turns a YouTube link, a pasted transcript or (planned) an uploaded recording into written posts: an X thread, a LinkedIn essay, opening hooks, clip-worthy quotes and a newsletter dispatch. Every post links back to the second it was spoken, and every quoted line is checked word-for-word against the real transcript. Success is a user who copies a post they are happy to publish within a minute or two of pasting a link.

## Positioning

The mechanism a neighbouring tool could not truthfully copy: grounding. Posts are tied to timestamps in the source, quotes carry a Verified / Paraphrased / Not found check against the actual transcript, and drafting refuses to start from a title alone. Voice calibration from the user's own writing sample is a second differentiator.

## Operating Context

Source material is a public YouTube video (captions, with a Gemini audio fallback), a pasted transcript with optional [MM:SS] markers, and later uploaded audio/video. Output goes straight to LinkedIn, X and email, so character limits (X 280 with URLs counted as 23, LinkedIn's ~210-character fold) are real constraints. Generation runs on Gemini free-tier models, which can be slow or overloaded, so the interface must show progress honestly while sections stream in.

## Capabilities and Constraints

- Working today: YouTube link or pasted transcript in; five streamed sections out (hooks and thesis, X thread, LinkedIn essay, clip moments with verification, newsletter); per-post refine with undo/redo; .md and .srt export; saved history; voice sample.
- Budget is $0 until paying customers exist: free tiers only (see PLAN.md "Running on $0"). Vercel Hobby forbids commercial use, so a paid host is needed before charging.
- Pricing is monthly tiers (Free / Creator / Pro). The numbers in PLAN.md are starting guesses, not decided prices.
- Open: transcript provider beyond captions, speech-to-text for uploads (Groq Whisper planned), whether auth is required before first use.

## Brand Commitments

Name: ScriptMatrix (renamed from VerveCast by the user on 2026-10-26). The existing visual identity in DESIGN.md ("Signal to Print", the Source Strip timeline, mineral-paper palette) is the incumbent world.

## Evidence on Hand

No customers, testimonials, press, usage numbers or benchmarks exist. The landing page may show a clearly labelled synthetic sample (lib/mock-fixtures.ts) but must not invent customer counts, logos, ratings or performance claims. Measured on 2026-10-26 with live free-tier Gemini: transcript in under 1 s, first text in 3 to 5 s, full run 17 to 22 s; these may be quoted only as "typically", never as guarantees.

## Product Principles

1. Grounded or silent: never write from a title alone; cite the second it was said.
2. Show the work as it happens: streaming text and honest stage names beat spinners and fake progress.
3. The user's voice wins: calibrate to their sample, flag machine-sounding phrases, make rewriting one click.
4. Copy-ready output: every post is shaped for where it will be published.
5. Honest limits: say plainly when a fallback was used, when a quote is paraphrased, when a service is busy.

## Accessibility & Inclusion

No product-specific requirement was stated. Working standard: WCAG AA contrast, full keyboard path through generate, edit and copy, visible focus, reduced-motion respected, usable at 375 px.
