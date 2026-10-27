"use client";

import { useState } from "react";
import { LinkedInPreview, NewsletterPreview, XPostPreview } from "@/components/previews/PostPreviews";
import { SAMPLE_AUTHOR, SAMPLE_LINKEDIN, SAMPLE_NEWSLETTER, SAMPLE_THREAD } from "@/lib/mock-fixtures";
import { cn } from "@/lib/utils";

const FORMATS = [
  { id: "x", label: "X thread", note: "Counted the way X counts, URLs included." },
  { id: "linkedin", label: "LinkedIn post", note: "Cut at the fold, so you can see what shows before “see more”." },
  { id: "newsletter", label: "Newsletter", note: "A subject line, a short dispatch and three takeaways." },
] as const;

type FormatId = (typeof FORMATS)[number]["id"];

/** The same sample talk, shown as the three things it becomes. */
export function Showcase() {
  const [active, setActive] = useState<FormatId>("x");
  const format = FORMATS.find((f) => f.id === active) ?? FORMATS[0];

  return (
    <section id="sample" className="relative isolate overflow-hidden border-y bg-sage/30">
      <div className="aurora opacity-60" aria-hidden="true" />
      <div className="relative z-10 mx-auto grid w-full max-w-[1180px] gap-10 px-4 py-20 sm:px-6 lg:grid-cols-12 lg:gap-14 lg:px-8">
        <div className="lg:col-span-5">
          <p className="text-sm font-medium text-accent">The result</p>
          <h2 className="display mt-3 max-w-[14ch] text-[clamp(2.25rem,5vw,4rem)]">Shaped for where it gets published.</h2>
          <p className="mt-5 max-w-[44ch] text-lg text-muted">
            One synthetic sample talk, written for this page, turned into the three formats. Pick one.
          </p>

          <div role="tablist" aria-label="Sample formats" className="mt-8 inline-flex flex-wrap gap-1 rounded-[calc(var(--radius-surface)+4px)] border bg-surface/80 p-1 backdrop-blur">
            {FORMATS.map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={active === f.id}
                onClick={() => setActive(f.id)}
                className={cn(
                  "rounded-[var(--radius-surface)] px-4 py-2 text-sm font-medium",
                  active === f.id ? "bg-ink text-paper" : "text-muted hover:text-ink"
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
          <p className="mt-4 max-w-[40ch] text-sm text-muted">{format.note}</p>
        </div>

        <div className="grid content-start gap-4 lg:col-span-7" key={active}>
          {active === "x" &&
            SAMPLE_THREAD.slice(0, 3).map((post, i) => (
              <XPostPreview
                key={i}
                className="settle"
                text={post.text}
                index={i}
                total={SAMPLE_THREAD.length}
                name={SAMPLE_AUTHOR}
                handle="foundersweekly"
                sourceSec={post.sourceSec}
              />
            ))}
          {active === "linkedin" && (
            <LinkedInPreview className="settle" text={SAMPLE_LINKEDIN} name={SAMPLE_AUTHOR} headline="Weekly lessons from the people who build" />
          )}
          {active === "newsletter" && <NewsletterPreview className="settle" text={SAMPLE_NEWSLETTER} />}
        </div>
      </div>
    </section>
  );
}
