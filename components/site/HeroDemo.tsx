"use client";

import { RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatTimecode } from "@/lib/format";
import { SAMPLE_AUTHOR, SAMPLE_THREAD, SAMPLE_TIMELINE, SAMPLE_TRANSCRIPT } from "@/lib/mock-fixtures";
import { prefersReducedMotion, watchPlayable } from "@/lib/motion";

const TABS = ["X thread", "LinkedIn", "Newsletter"];

// The first three posts of the sample thread, each with the second it cites.
const POSTS = SAMPLE_THREAD.slice(0, 3).map((p, i) => ({ n: i + 1, sec: p.sourceSec ?? 0, text: p.text }));
const LAST = POSTS.length - 1;
const CHARS_PER_TICK = 2;
const TICK_MS = 28;
const HOLD_MS = 900;

const DURATION = SAMPLE_TIMELINE?.durationSec ?? 710;
const RAW = SAMPLE_TIMELINE?.density ?? [];
const BARS = 64;
const DENSITY = Array.from({ length: BARS }, (_, i) => {
  const from = Math.floor((i * RAW.length) / BARS);
  const to = Math.max(from + 1, Math.floor(((i + 1) * RAW.length) / BARS));
  const slice = RAW.slice(from, to);
  return slice.length ? Math.max(...slice) : 0.1;
});

function spokenAt(sec: number) {
  return SAMPLE_TRANSCRIPT.reduce((best, seg) => (seg.sec <= sec && seg.sec >= best.sec ? seg : best), SAMPLE_TRANSCRIPT[0]);
}

// The line spoken at each post's second, for the "Said at" box.
const SPOKEN = POSTS.map((p) => spokenAt(p.sec));

// The finished thread: what the page shows without script, with reduced motion, and once typing ends.
const FINISHED = { idx: LAST, chars: Number.POSITIVE_INFINITY };

const stateOf = (i: number, view: { idx: number; chars: number }) =>
  i < view.idx ? "done" : i > view.idx ? "wait" : view.chars >= POSTS[i].text.length ? "done" : "typing";

/**
 * The studio mock-up: on scroll into view the X thread types itself in, one post at a time, the way
 * the real studio streams. A post's "Said at" chip lands when it finishes. Plays once per visit.
 */
export function HeroDemo() {
  const root = useRef<HTMLDivElement>(null);
  const [view, setView] = useState(FINISHED);
  const [run, setRun] = useState(0);

  useEffect(() => {
    const el = root.current;
    if (!el || prefersReducedMotion()) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let playable = false;
    let started = false;
    let phase: "type" | "hold" | "done" = "type";
    let idx = 0;
    let chars = 0;

    const step = () => {
      timer = undefined;
      if (!playable || phase === "done") return;
      if (phase === "type") {
        const len = POSTS[idx].text.length;
        chars = Math.min(len, chars + CHARS_PER_TICK);
        setView({ idx, chars });
        if (chars < len) timer = setTimeout(step, TICK_MS);
        else {
          phase = "hold";
          timer = setTimeout(step, HOLD_MS);
        }
        return;
      }
      if (idx < LAST) {
        idx += 1;
        chars = 0;
        phase = "type";
        setView({ idx, chars });
        timer = setTimeout(step, 160);
      } else phase = "done";
    };

    const unwatch = watchPlayable(
      el,
      (now) => {
        playable = now;
        if (!started) {
          // Clear the finished thread before it is seen, then type it in once it is.
          setView({ idx: 0, chars: 0 });
          if (!now) return;
          started = true;
          timer = setTimeout(step, 400);
          return;
        }
        if (!now && timer) {
          clearTimeout(timer);
          timer = undefined;
        } else if (now && !timer) timer = setTimeout(step, TICK_MS);
      },
      0.35
    );
    return () => {
      unwatch();
      if (timer) clearTimeout(timer);
    };
  }, [run]);

  const current = POSTS[view.idx];
  const ratio = current.sec / DURATION;
  const spoken = spokenAt(current.sec);

  return (
    <div ref={root}>
      <p className="sr-only">
        A demonstration of the studio: the X thread written from the sample talk types itself in, one post at a time, and each post shows
        the second of the talk it came from.
      </p>
      <div className="s-demo" aria-hidden="true">
        <div className="s-demo-left">
          <div className="s-demo-strip">
            <div className="s-demo-bars">
              {DENSITY.map((d, i) => (
                <span key={i} data-on={(i + 0.5) / DENSITY.length <= ratio} style={{ height: `${Math.max(6, d * 100)}%` }} />
              ))}
            </div>
            <span className="s-demo-track">
              <span className="s-demo-head" style={{ transform: `translateX(${ratio * 100}%)` }}>
                <span />
              </span>
            </span>
          </div>
          <div className="s-demo-time s-mono">
            <span>0:00</span>
            <span style={{ color: "var(--ink)" }}>{formatTimecode(current.sec)}</span>
            <span>{formatTimecode(DURATION)}</span>
          </div>
          <div className="s-said">
            <span className="s-mono" style={{ color: "var(--muted)" }}>
              SAID AT {formatTimecode(spoken.sec)}
            </span>
            {/* All three lines share one cell, so the box keeps the tallest one's height. */}
            <div className="s-stack">
              {SPOKEN.map((line) => (
                <blockquote key={line.sec} className={line.sec === spoken.sec ? "s-swap" : undefined} data-active={line.sec === spoken.sec}>
                  “{line.text}”
                </blockquote>
              ))}
            </div>
            {/* The moments this thread is written from, filling the column to the posts' height. */}
            <ol className="s-moments">
              {POSTS.map((p, i) => {
                const state = stateOf(i, view);
                return (
                  <li key={p.n} data-state={state}>
                    <span className="s-moment-time s-mono">{formatTimecode(p.sec)}</span>
                    <span>Post {p.n}</span>
                    <span className="s-moment-state">{state === "done" ? "Written" : state === "typing" ? "Writing…" : "Next"}</span>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>

        <div>
          <div className="s-tabs">
            {TABS.map((t, i) => (
              <span key={t} className="s-tab" data-active={i === 0}>
                {t}
              </span>
            ))}
          </div>
          <ol className="s-thread">
            {POSTS.map((p, i) => {
              const state = stateOf(i, view);
              return (
                <li key={p.n} className="s-tpost" data-state={state}>
                  <span className="s-avatar">FW</span>
                  <div>
                    <div className="s-tpost-head">
                      <span>
                        <strong style={{ fontWeight: 600 }}>{SAMPLE_AUTHOR}</strong>{" "}
                        <span style={{ color: "var(--muted)" }}>
                          · {p.n}/{SAMPLE_THREAD.length}
                        </span>
                      </span>
                      <span className="s-receipt s-mono s-chip-in" data-on={state === "done"}>
                        Said at {formatTimecode(p.sec)}
                      </span>
                    </div>
                    {/* The full post holds the space, invisibly, so typing never changes the height. */}
                    <p className="s-tpost-text s-stack">
                      <span data-active="false">{p.text}</span>
                      <span>
                        {i === view.idx ? p.text.slice(0, view.chars) : p.text}
                        {state === "typing" && <span className="s-caret" />}
                      </span>
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
      <div className="s-demo-foot">
        <button type="button" aria-label="Replay the thread demo" className="s-btn s-btn-line s-replay" onClick={() => setRun((r) => r + 1)}>
          <RotateCcw size={15} aria-hidden="true" /> Replay
        </button>
      </div>
    </div>
  );
}
