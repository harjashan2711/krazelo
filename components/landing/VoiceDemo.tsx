"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

// One sentence from the synthetic sample talk, written three ways.
const VOICES = [
  {
    id: "editorial",
    label: "Direct editorial",
    text: "Setup tickets fell by two thirds after the wizard was removed. That paid for the whole project in a month.",
  },
  {
    id: "founder",
    label: "Founder field notes",
    text: "We deleted the wizard and setup tickets dropped by two thirds. I did not expect it to pay for itself in a month, but it did.",
  },
  {
    id: "operator",
    label: "Punchy operator",
    text: "Wizard gone. Setup tickets down two thirds. Project paid for itself in a month.",
  },
] as const;

export function VoiceDemo() {
  const [active, setActive] = useState<(typeof VOICES)[number]["id"]>("editorial");
  const voice = VOICES.find((v) => v.id === active) ?? VOICES[0];

  return (
    <section className="mx-auto w-full max-w-[1240px] px-4 py-20 sm:px-6 lg:px-8">
      <div className="grid gap-10 md:grid-cols-12 md:gap-12">
        <div className="md:col-span-5">
          <h2 className="display text-[clamp(2rem,4.6vw,3.5rem)]">Same facts, your sentences.</h2>
          <p className="mt-5 max-w-[46ch] text-base leading-relaxed text-muted">
            Pick a tone, or paste a few paragraphs you have written. ScriptMatrix matches your sentence length and word
            choice, and keeps the numbers and names exactly as they were said.
          </p>
        </div>

        <div className="md:col-span-7">
          <div role="radiogroup" aria-label="Voice" className="inline-flex flex-wrap gap-1 rounded-[var(--radius-surface)] bg-sage p-1">
            {VOICES.map((v) => (
              <button
                key={v.id}
                type="button"
                role="radio"
                aria-checked={v.id === active}
                onClick={() => setActive(v.id)}
                className={cn(
                  "rounded-[var(--radius-control)] px-3.5 py-2 text-sm font-medium",
                  v.id === active ? "bg-surface text-ink shadow-[var(--shadow-raised)]" : "text-muted hover:text-ink"
                )}
              >
                {v.label}
              </button>
            ))}
          </div>

          <div className="mt-4 rounded-[var(--radius-surface)] border bg-surface p-6" aria-live="polite">
            <p key={voice.id} className="settle text-[1.25rem] leading-snug sm:text-[1.4rem]">
              {voice.text}
            </p>
          </div>
          <p className="mt-3 text-sm text-muted">Three sample rewrites of one sentence from the synthetic talk.</p>
        </div>
      </div>
    </section>
  );
}
