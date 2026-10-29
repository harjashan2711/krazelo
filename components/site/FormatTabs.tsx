"use client";

import { useEffect, useRef, useState } from "react";
import { LinkedInPreview, NewsletterPreview, XPostPreview } from "@/components/previews/PostPreviews";
import { SAMPLE_AUTHOR, SAMPLE_LINKEDIN, SAMPLE_NEWSLETTER, SAMPLE_THREAD } from "@/lib/mock-fixtures";

const FORMATS = [
  { id: "x", label: "X thread" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "newsletter", label: "Newsletter" },
] as const;

type FormatId = (typeof FORMATS)[number]["id"];

/** The sample talk as the three things it becomes, behind underlined tabs. */
export function FormatTabs() {
  const [active, setActive] = useState<FormatId>("x");
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const ink = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = tabs.current[FORMATS.findIndex((f) => f.id === active)];
    if (el && ink.current) {
      ink.current.style.width = `${el.offsetWidth}px`;
      ink.current.style.transform = `translateX(${el.offsetLeft}px)`;
    }
  }, [active]);

  const move = (dir: 1 | -1) => {
    const i = (FORMATS.findIndex((f) => f.id === active) + dir + FORMATS.length) % FORMATS.length;
    setActive(FORMATS[i].id);
    tabs.current[i]?.focus();
  };

  return (
    <div>
      <div role="tablist" aria-label="Sample formats" className="s-tabs">
        {FORMATS.map((f, i) => (
          <button
            key={f.id}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`fmt-${f.id}`}
            aria-selected={active === f.id}
            aria-controls="fmt-panel"
            tabIndex={active === f.id ? 0 : -1}
            className="s-tab"
            onClick={() => setActive(f.id)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") move(1);
              if (e.key === "ArrowLeft") move(-1);
            }}
          >
            {f.label}
          </button>
        ))}
        <span ref={ink} className="s-tab-ink" aria-hidden="true" />
      </div>
      <div id="fmt-panel" role="tabpanel" aria-labelledby={`fmt-${active}`} className="s-swap" key={active} style={{ marginTop: 16, display: "grid", gap: 10 }}>
        {active === "x" &&
          SAMPLE_THREAD.slice(0, 2).map((post, i) => (
            <XPostPreview
              key={i}
              text={post.text}
              index={i}
              total={SAMPLE_THREAD.length}
              name={SAMPLE_AUTHOR}
              handle="foundersweekly"
              sourceSec={post.sourceSec}
            />
          ))}
        {active === "linkedin" && <LinkedInPreview text={SAMPLE_LINKEDIN} name={SAMPLE_AUTHOR} headline="Weekly lessons from the people who build" />}
        {active === "newsletter" && <NewsletterPreview text={SAMPLE_NEWSLETTER} />}
      </div>
    </div>
  );
}
