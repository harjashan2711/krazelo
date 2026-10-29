"use client";

import { useEffect, useRef } from "react";
import { formatTimecode } from "@/lib/format";
import { SAMPLE_THREAD, SAMPLE_TIMELINE, sampleClips } from "@/lib/mock-fixtures";
import { watchPlayable } from "@/lib/motion";

// The hero's picture, drawn from the product's own parts: the sample talk's speech-density bars,
// lime timestamp chips at three moments, and the posts those moments became. A light playhead sweeps
// the talk on a 7s loop; as it reaches each chip the chip pulses and its post rises into place, and
// all three fade out just before the loop restarts.
// The loop is plain CSS, so it starts with the first paint and never waits for script. Script only
// pauses it while it is off screen or the tab is hidden. With reduced motion it is a still picture
// with all three posts showing.
// Every timecode is the real one for the line beside it in the (synthetic, labelled) sample talk.

const DURATION = SAMPLE_TIMELINE?.durationSec ?? 710;
const RAW = SAMPLE_TIMELINE?.density ?? [];
const BARS = 48;
const DENSITY = Array.from({ length: BARS }, (_, i) => {
  const from = Math.floor((i * RAW.length) / BARS);
  const to = Math.max(from + 1, Math.floor(((i + 1) * RAW.length) / BARS));
  const slice = RAW.slice(from, to);
  return slice.length ? Math.max(...slice) : 0.2;
});

const clip = (text: string, n: number) =>
  text.length > n ? `${text.slice(0, n).replace(/\s+\S*$/, "").replace(/[.,;:]+$/, "")}…` : text;

// The sample moments nearest a quarter, a half and four fifths of the way through: two thread posts
// (cited to the second they came from) and a clip quote (the speaker's exact words at that second).
const QUOTE = sampleClips()[1];
const MOMENTS = [
  { net: `X thread · 4/${SAMPLE_THREAD.length}`, sec: SAMPLE_THREAD[3].sourceSec ?? 0, text: clip(SAMPLE_THREAD[3].text, 96) },
  { net: "Clip · quote card", sec: QUOTE.startSec, text: `“${QUOTE.quote}”` },
  { net: `X thread · 7/${SAMPLE_THREAD.length}`, sec: SAMPLE_THREAD[6].sourceSec ?? 0, text: clip(SAMPLE_THREAD[6].text, 96) },
];

// One keyframe set per moment, placed at that moment's share of the talk (the prototype's timing):
// the chip peaks as the playhead reaches it, and the card is in 5% of the loop later and holds to 94%.
const pct = (n: number) => `${Math.min(100, Math.max(0, n)).toFixed(2)}%`;
const KEYFRAMES = MOMENTS.map((m, i) => {
  const at = (m.sec / DURATION) * 100;
  return `@keyframes s-viz-chip-${i}{0%,${pct(at - 4)}{transform:scale(1)}${pct(at)}{transform:scale(1.28)}${pct(at + 6)},100%{transform:scale(1)}}
@keyframes s-viz-card-${i}{0%,${pct(at + 1)}{opacity:0;transform:translateY(14px) scale(.96)}${pct(at + 6)},94%{opacity:1;transform:none}100%{opacity:0;transform:translateY(-6px)}}`;
}).join("\n");

export function HeroVisual() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    return watchPlayable(el, (playable) => {
      el.dataset.paused = String(!playable);
    });
  }, []);

  return (
    <div ref={root} className="s-viz" aria-hidden="true">
      <style>{KEYFRAMES}</style>
      <div className="s-viz-wave">
        <div className="s-viz-bars">
          {DENSITY.map((d, i) => (
            <span key={i} style={{ height: `${Math.max(10, d * 100)}%`, opacity: 0.55 + d * 0.45 }} />
          ))}
        </div>
        <span className="s-viz-sweep">
          <span className="s-viz-head" />
        </span>
        {MOMENTS.map((m, i) => (
          <span
            key={m.sec}
            className="s-viz-chip s-viz-mark"
            style={{ left: `calc(18px + (100% - 36px) * ${m.sec / DURATION})`, ["--chip" as string]: `s-viz-chip-${i}` }}
          >
            {formatTimecode(m.sec)}
          </span>
        ))}
      </div>

      <div className="s-viz-cards">
        {MOMENTS.map((m, i) => (
          <div key={m.sec} className="s-viz-card" style={{ ["--card" as string]: `s-viz-card-${i}` }}>
            <div className="s-viz-card-head">
              <span>{m.net}</span>
              <span className="s-viz-chip">{formatTimecode(m.sec)}</span>
            </div>
            <p>{m.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
