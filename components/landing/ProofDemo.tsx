"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { SourceStrip, type StripPin } from "@/components/SourceStrip";
import { formatTimecode } from "@/lib/format";
import { sampleClips, SAMPLE_THREAD, SAMPLE_TIMELINE, SAMPLE_TRANSCRIPT } from "@/lib/mock-fixtures";

const START_AT = SAMPLE_THREAD[2].sourceSec ?? 118;

/** Hero demonstration: drag the playhead, see the sentence that was said and the post it became. */
export function ProofDemo() {
  const timeline = SAMPLE_TIMELINE;
  const pins = useMemo<StripPin[]>(
    () => [
      ...SAMPLE_THREAD.map((p, i) => ({
        id: `post-${i}`,
        sec: p.sourceSec ?? 0,
        label: `Post ${i + 1} of the thread`,
        tone: "post" as const,
      })),
      ...sampleClips().map((c, i) => ({
        id: `clip-${i}`,
        sec: c.startSec,
        label: `Clip: ${c.headline}`,
        tone: "clip" as const,
      })),
    ],
    []
  );

  const [playhead, setPlayhead] = useState(START_AT);
  const touched = useRef(false);

  // A short intro sweep shows the strip is alive; any interaction cancels it.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const began = performance.now();
    const duration = 1500;
    const tick = (now: number) => {
      if (touched.current) return;
      const p = Math.min(1, (now - began) / duration);
      setPlayhead(Math.round(START_AT * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const scrub = (sec: number) => {
    touched.current = true;
    setPlayhead(sec);
  };

  // The post nearest the playhead, and the line that was spoken at the second it cites.
  const activeIndex = SAMPLE_THREAD.reduce(
    (best, post, i) =>
      Math.abs((post.sourceSec ?? 0) - playhead) < Math.abs((SAMPLE_THREAD[best].sourceSec ?? 0) - playhead)
        ? i
        : best,
    0
  );
  const post = SAMPLE_THREAD[activeIndex];
  const spoken =
    SAMPLE_TRANSCRIPT.find((s) => s.sec === post.sourceSec) ??
    SAMPLE_TRANSCRIPT.reduce((a, b) => (Math.abs(b.sec - (post.sourceSec ?? 0)) < Math.abs(a.sec - (post.sourceSec ?? 0)) ? b : a));

  return (
    <div>
      <SourceStrip
        timeline={timeline}
        pins={pins}
        playhead={playhead}
        onScrub={scrub}
        onPinSelect={(pin) => scrub(pin.sec)}
        label="Sample talk, about twelve minutes. Drag the playhead to a different moment."
        heightClass="h-28 sm:h-32"
      />

      <div className="mt-5 grid gap-3 md:grid-cols-[1fr_auto_1fr] md:gap-0 md:items-stretch">
        <section aria-live="polite" className="rounded-[var(--radius-surface)] border bg-paper p-5">
          <h3 className="text-sm font-medium text-muted">
            You said, at <span className="font-mono tabular text-ink">{formatTimecode(spoken.sec)}</span>
          </h3>
          <blockquote key={`q-${activeIndex}`} className="reading settle mt-2 text-[1.0625rem]">
            “{spoken.text}”
          </blockquote>
        </section>

        <div aria-hidden="true" className="relative hidden w-16 items-center justify-center md:flex">
          <span className="absolute inset-x-0 top-1/2 h-px bg-accent" />
          <span className="relative z-10 rounded-full bg-accent px-2 py-0.5 font-mono text-xs tabular text-on-accent">
            {formatTimecode(post.sourceSec)}
          </span>
        </div>

        <section aria-live="polite" className="rounded-[var(--radius-surface)] border border-accent/25 bg-accent-soft p-5">
          <h3 className="text-sm font-medium text-muted">
            It became post <span className="tabular text-ink">{activeIndex + 1}</span> of {SAMPLE_THREAD.length} in the X thread
          </h3>
          <p key={`p-${activeIndex}`} className="settle mt-2 text-[1.0625rem] leading-relaxed">
            {post.text}
          </p>
        </section>
      </div>

      <p className="mt-4 text-sm text-muted">
        Sample talk written for this page. Colored diamonds mark thread posts and white diamonds mark clip moments. Drag
        the playhead, press a diamond, or use the arrow keys.
      </p>
    </div>
  );
}
