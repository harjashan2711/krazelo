"use client";

import { useEffect, useRef } from "react";
import { watchPlayable } from "@/lib/motion";

// Speech on the left (bars that breathe), a pulse that carries it across, and lines of writing on the right.
const BARS = Array.from({ length: 30 }, (_, i) => 22 + Math.round(Math.abs(Math.sin(i * 1.3) * 52 + Math.cos(i * 0.7) * 18)));
const LINES = [300, 250, 320, 190, 280];

/** Its loops pause while it is off screen or the tab is hidden: SVG animations run on the main thread. */
export function Wave() {
  const root = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    return watchPlayable(el, (playable) => el.setAttribute("data-paused", String(!playable)));
  }, []);

  return (
    <svg ref={root} className="s-wave" viewBox="0 0 1000 200" role="img" aria-label="Speech becomes lines of writing.">
      {BARS.map((h, i) => (
        <rect key={i} className="w" x={20 + i * 10} y={100 - h / 2} width="5" height={h} rx="2" fill="#c4f06b" opacity={0.35 + (i % 5) * 0.12} style={{ ["--i" as string]: i }} />
      ))}
      <line x1="345" y1="100" x2="615" y2="100" stroke="rgb(255 255 255 / 0.18)" strokeWidth="1" strokeDasharray="3 6" />
      <circle className="pulse" cx="345" cy="100" r="6" fill="#c4f06b" />
      {LINES.map((w, i) => (
        <path
          key={i}
          className="ln"
          d={`M 650 ${44 + i * 28} H ${650 + w}`}
          stroke={i === 0 ? "#c4f06b" : "rgb(238 240 232 / 0.75)"}
          strokeWidth={i === 0 ? 7 : 5}
          strokeLinecap="round"
          fill="none"
          style={{ ["--i" as string]: i }}
        />
      ))}
    </svg>
  );
}
