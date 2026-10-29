"use client";

import { useEffect, useId, useRef, useState } from "react";
import { formatTimecode } from "@/lib/format";
import { SAMPLE_THREAD, SAMPLE_TIMELINE, SAMPLE_TRANSCRIPT } from "@/lib/mock-fixtures";
import { loadGsap, prefersReducedMotion } from "@/lib/motion";

const START_AT = SAMPLE_THREAD[2].sourceSec ?? 118;
const DURATION = SAMPLE_TIMELINE?.durationSec ?? 710;
const RAW = SAMPLE_TIMELINE?.density ?? [];
const BARS = 64;
const DENSITY = Array.from({ length: BARS }, (_, i) => {
  const from = Math.floor((i * RAW.length) / BARS);
  const to = Math.max(from + 1, Math.floor(((i + 1) * RAW.length) / BARS));
  const slice = RAW.slice(from, to);
  return slice.length ? Math.max(...slice) : 0.1;
});

// Each thread post, and the line spoken at the second it cites.
const MOMENTS = SAMPLE_THREAD.map((post) => {
  const sec = post.sourceSec ?? 0;
  const spoken =
    SAMPLE_TRANSCRIPT.find((s) => s.sec === sec) ??
    SAMPLE_TRANSCRIPT.reduce((a, b) => (Math.abs(b.sec - sec) < Math.abs(a.sec - sec) ? b : a));
  return { sec, post: post.text, spoken };
});

const nearest = (sec: number) =>
  MOMENTS.reduce((best, m, i) => (Math.abs(m.sec - sec) < Math.abs(MOMENTS[best].sec - sec) ? i : best), 0);

/**
 * Drag the playhead (a real range input), see the sentence that was said and the post it became.
 * Until someone touches it, scrolling the section through the viewport moves the playhead.
 */
export function ProofDemo() {
  const root = useRef<HTMLDivElement>(null);
  const inputId = useId();
  const [playhead, setPlayhead] = useState(START_AT);
  // Announce changes only once the person drives the slider, not while scrolling moves it.
  const [touched, setTouched] = useState(false);
  const touchedRef = useRef(false);
  const release = useRef<() => void>(() => {});

  useEffect(() => {
    const el = root.current;
    if (!el || prefersReducedMotion()) return;
    let cancelled = false;
    // GSAP is fetched only as the section comes near, so a visit that never scrolls never loads it.
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        void loadGsap().then(link);
      },
      { rootMargin: "600px 0px" }
    );
    near.observe(el);
    const link = ({ gsap }: Awaited<ReturnType<typeof loadGsap>>) => {
      if (cancelled || touchedRef.current) return;
      const proxy = { sec: 0 };
      const tween = gsap.to(proxy, {
        sec: DURATION,
        ease: "none",
        scrollTrigger: { trigger: el, start: "top 85%", end: "bottom 40%", scrub: 0.6 },
        onUpdate: () => {
          if (!touchedRef.current) setPlayhead(Math.round(proxy.sec));
        },
      });
      release.current = () => {
        tween.scrollTrigger?.kill();
        tween.kill();
      };
    };
    return () => {
      cancelled = true;
      near.disconnect();
      release.current();
    };
  }, []);

  const takeOver = () => {
    if (touchedRef.current) return;
    touchedRef.current = true;
    setTouched(true);
    release.current();
  };

  const active = nearest(playhead);
  const ratio = Math.min(1, playhead / DURATION);
  const live = touched ? "polite" : "off";

  return (
    <div ref={root}>
      <div className="s-proof">
        <div className="s-proof-strip" aria-hidden="true">
          <div className="s-proof-bars">
            {DENSITY.map((d, i) => (
              <span key={i} data-on={(i + 0.5) / BARS <= ratio} style={{ height: `${Math.max(8, d * 100)}%` }} />
            ))}
          </div>
          {MOMENTS.map((m, i) => (
            <span key={m.sec} className="s-proof-tick" data-on={i === active} style={{ left: `calc(12px + (100% - 24px) * ${m.sec / DURATION})` }} />
          ))}
          <span className="s-proof-track">
            <span className="s-proof-head" style={{ transform: `translateX(${ratio * 100}%)` }}>
              <span />
            </span>
          </span>
        </div>
        <label htmlFor={inputId} className="sr-only">
          Playhead position in the sample talk
        </label>
        <input
          id={inputId}
          type="range"
          className="s-proof-range"
          min={0}
          max={DURATION}
          step={5}
          value={playhead}
          aria-valuetext={`${formatTimecode(playhead)}, post ${active + 1} of ${MOMENTS.length}`}
          onPointerDown={takeOver}
          onKeyDown={takeOver}
          onChange={(e) => {
            takeOver();
            setPlayhead(Number(e.target.value));
          }}
        />
        <div className="s-proof-time s-mono" aria-hidden="true">
          <span>0:00</span>
          <span className="s-proof-now">{formatTimecode(playhead)}</span>
          <span>{formatTimecode(DURATION)}</span>
        </div>
      </div>

      <div className="s-proof-pair">
        <section aria-live={live} className="s-proof-card">
          <h3 className="s-mono">
            YOU SAID, AT <b>{formatTimecode(MOMENTS[active].spoken.sec)}</b>
          </h3>
          {/* Every line sits in the same grid cell, so the card is always as tall as the longest one
              and nothing below it moves as the playhead changes. */}
          <div className="s-stack">
            {MOMENTS.map((m, i) => (
              <blockquote key={m.sec} className={i === active ? "s-swap-in" : undefined} data-active={i === active}>
                “{m.spoken.text}”
              </blockquote>
            ))}
          </div>
        </section>
        <section aria-live={live} className="s-proof-card" data-tone="lime">
          <h3 className="s-mono">
            IT BECAME POST {active + 1} OF {MOMENTS.length} IN THE X THREAD
          </h3>
          <div className="s-stack">
            {MOMENTS.map((m, i) => (
              <p key={m.sec} className={i === active ? "s-swap-in" : undefined} data-active={i === active}>
                {m.post}
              </p>
            ))}
          </div>
        </section>
      </div>

      <p className="s-proof-note">
        Sample talk written for this page. Each tick marks the second a thread post cites. Drag the playhead, or focus it and use
        the arrow keys.
      </p>
    </div>
  );
}
