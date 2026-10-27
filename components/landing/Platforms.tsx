"use client";

import { useId, useRef, useState } from "react";
import { LinkedInPreview, NewsletterPreview, XPostPreview } from "@/components/previews/PostPreviews";
import {
  SAMPLE_AUTHOR,
  SAMPLE_LINKEDIN,
  SAMPLE_NEWSLETTER,
  SAMPLE_THREAD,
} from "@/lib/mock-fixtures";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "x", label: "X thread", note: "Counts characters the way X does, links included, and shows each post alone." },
  { id: "linkedin", label: "LinkedIn post", note: "Marks the point where the feed cuts your opening off with “see more”." },
  { id: "newsletter", label: "Newsletter", note: "A subject line, about 120 words and three takeaways, ready to paste." },
] as const;

type TabId = (typeof TABS)[number]["id"];

const THREAD_PREVIEW = [0, 1, 3, 6];

export function Platforms() {
  const [active, setActive] = useState<TabId>("x");
  const baseId = useId();
  const refs = useRef<Record<TabId, HTMLButtonElement | null>>({ x: null, linkedin: null, newsletter: null });

  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    const last = TABS.length - 1;
    const target =
      e.key === "ArrowDown" || e.key === "ArrowRight"
        ? index === last ? 0 : index + 1
        : e.key === "ArrowUp" || e.key === "ArrowLeft"
          ? index === 0 ? last : index - 1
          : e.key === "Home" ? 0 : e.key === "End" ? last : null;
    if (target === null) return;
    e.preventDefault();
    const id = TABS[target].id;
    setActive(id);
    refs.current[id]?.focus();
  };

  return (
    <section id="sample" className="border-y bg-sage/40">
      <div className="mx-auto w-full max-w-[1240px] px-4 py-20 sm:px-6 lg:px-8">
        <h2 className="display max-w-[16ch] text-[clamp(2rem,4.6vw,3.5rem)]">Shaped for where it gets published.</h2>

        <div className="mt-10 grid gap-10 md:grid-cols-12">
          <div role="tablist" aria-label="Output formats" aria-orientation="vertical" className="flex flex-col gap-1 md:col-span-4">
            {TABS.map((tab, i) => {
              const selected = tab.id === active;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    refs.current[tab.id] = el;
                  }}
                  id={`${baseId}-tab-${tab.id}`}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  aria-controls={`${baseId}-panel`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActive(tab.id)}
                  onKeyDown={(e) => onKeyDown(e, i)}
                  className={cn(
                    "rounded-[var(--radius-surface)] px-4 py-3 text-left",
                    selected ? "bg-surface shadow-[var(--shadow-raised)]" : "hover:bg-surface/60"
                  )}
                >
                  <span className="block text-lg font-semibold">{tab.label}</span>
                  <span className={cn("mt-0.5 block text-sm text-muted", !selected && "hidden md:block")}>{tab.note}</span>
                </button>
              );
            })}
            <p className="mt-4 px-4 text-sm text-muted">Sample output from a synthetic talk written for this page.</p>
          </div>

          <div
            id={`${baseId}-panel`}
            role="tabpanel"
            aria-labelledby={`${baseId}-tab-${active}`}
            tabIndex={0}
            className="md:col-span-8"
          >
            <div key={active} className="settle mx-auto max-w-[620px] space-y-3">
              {active === "x" &&
                // Posts 1, 2, 4 and 7: different from the hero's default and from the cited pair above.
                THREAD_PREVIEW.map((i) => (
                  <XPostPreview
                    key={i}
                    text={SAMPLE_THREAD[i].text}
                    index={i}
                    total={SAMPLE_THREAD.length}
                    name={SAMPLE_AUTHOR}
                    handle="foundersweekly"
                    sourceSec={SAMPLE_THREAD[i].sourceSec}
                  />
                ))}
              {active === "linkedin" && (
                <LinkedInPreview text={SAMPLE_LINKEDIN} name={SAMPLE_AUTHOR} headline="Sample profile, not a real account" />
              )}
              {active === "newsletter" && <NewsletterPreview text={SAMPLE_NEWSLETTER} />}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
