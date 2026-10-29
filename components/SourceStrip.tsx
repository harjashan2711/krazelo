"use client";

import { useCallback, useId, useRef, useState } from "react";
import { formatTimecode } from "@/lib/format";
import type { Timeline } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface StripPin {
  id: string;
  sec: number;
  label: string;
  tone?: "clip" | "post";
}

interface SourceStripProps {
  timeline?: Timeline;
  pins?: StripPin[];
  /** Playhead position in seconds. When `onScrub` is set the strip becomes a slider. */
  playhead?: number | null;
  onScrub?: (sec: number) => void;
  onPinSelect?: (pin: StripPin) => void;
  /** Bars gently breathe while a generation is running. */
  live?: boolean;
  label: string;
  className?: string;
  heightClass?: string;
}

// Bar count follows the data, so campaigns saved with an older, coarser timeline still render.
const IDLE_BARS = 120;
const IDLE_DENSITY = 0.07;

export function SourceStrip({
  timeline,
  pins = [],
  playhead = null,
  onScrub,
  onPinSelect,
  live = false,
  label,
  className,
  heightClass = "h-24",
}: SourceStripProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const descId = useId();
  const duration = timeline?.durationSec ?? 0;
  const BARS = timeline?.density.length ?? IDLE_BARS;
  const scrubbable = Boolean(onScrub && duration > 0);

  const secFromX = useCallback(
    (clientX: number) => {
      const rect = trackRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0) return 0;
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      return Math.round(ratio * duration);
    },
    [duration]
  );

  const playRatio = playhead !== null && duration > 0 ? Math.min(1, playhead / duration) : null;

  return (
    <div className={cn("select-none", className)}>
      <div
        ref={trackRef}
        role={scrubbable ? "slider" : "img"}
        aria-label={label}
        aria-describedby={descId}
        tabIndex={scrubbable ? 0 : undefined}
        aria-valuemin={scrubbable ? 0 : undefined}
        aria-valuemax={scrubbable ? duration : undefined}
        aria-valuenow={scrubbable ? (playhead ?? 0) : undefined}
        aria-valuetext={scrubbable ? formatTimecode(playhead ?? 0) : undefined}
        className={cn(
          "relative w-full overflow-visible rounded-[var(--radius-surface)] bg-studio px-3 touch-pan-y",
          heightClass,
          scrubbable && "cursor-ew-resize",
          dragging && "cursor-grabbing"
        )}
        onPointerDown={(e) => {
          if (!scrubbable) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(true);
          onScrub?.(secFromX(e.clientX));
        }}
        onPointerMove={(e) => {
          if (dragging) onScrub?.(secFromX(e.clientX));
        }}
        onPointerUp={(e) => {
          setDragging(false);
          if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
        }}
        onKeyDown={(e) => {
          if (!scrubbable) return;
          const now = playhead ?? 0;
          const step = e.shiftKey ? 30 : 5;
          let next: number | null = null;
          if (e.key === "ArrowRight" || e.key === "ArrowUp") next = now + step;
          else if (e.key === "ArrowLeft" || e.key === "ArrowDown") next = now - step;
          else if (e.key === "Home") next = 0;
          else if (e.key === "End") next = duration;
          if (next !== null) {
            e.preventDefault();
            onScrub?.(Math.min(duration, Math.max(0, next)));
          }
        }}
      >
        {/* Density bars */}
        <div className="absolute inset-x-3 bottom-3 top-7 flex items-end gap-px" aria-hidden="true">
          {Array.from({ length: BARS }, (_, i) => {
            const d = timeline?.density[i] ?? IDLE_DENSITY;
            const played = playRatio === null || (i + 0.5) / BARS <= playRatio;
            return (
              <span
                key={i}
                className={cn(
                  "strip-bar flex-1 rounded-[1px] transition-colors duration-150",
                  played ? "bg-studio-bar" : "bg-studio-bar-dim",
                  live && !timeline && "pulse-live"
                )}
                style={{
                  height: `${Math.max(5, d * 100)}%`,
                  animationDelay: `${Math.min(i * (120 / BARS), 60) * 6}ms`,
                  ...(live && !timeline ? { animationDelay: `${(i % 12) * 90}ms` } : {}),
                }}
              />
            );
          })}
        </div>

        {/* Pins. Drawn once; with a fine pointer each is also a button. On touch screens pins sit too
            close together for a thumb, so the row of buttons under the strip takes their place. */}
        {duration > 0 &&
          pins.map((pin) => {
            const left = `calc(0.75rem + (100% - 1.5rem) * ${Math.min(1, pin.sec / duration)})`;
            return (
              <span key={pin.id}>
                <span aria-hidden="true" className="pointer-events-none absolute top-1.5 z-10 -ml-2 flex h-5 w-4 justify-center" style={{ left }}>
                  <PinMark tone={pin.tone} className="mt-0.5 size-2.5" />
                </span>
                <button
                  type="button"
                  aria-label={`${pin.label} at ${formatTimecode(pin.sec)}`}
                  title={`${formatTimecode(pin.sec)} · ${pin.label}`}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => onPinSelect?.(pin)}
                  className="absolute top-1.5 z-10 -ml-2 h-5 w-4 after:absolute after:-inset-x-[14px] after:-inset-y-3 after:content-[''] focus-visible:outline-accent pointer-coarse:hidden"
                  style={{ left }}
                />
              </span>
            );
          })}

        {/* Playhead */}
        {playRatio !== null && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-1.5 z-20 w-0.5 -translate-x-1/2 rounded-full bg-on-studio shadow-[0_0_0_2px_var(--studio)]"
            style={{ left: `calc(0.75rem + (100% - 1.5rem) * ${playRatio})` }}
          >
            <span className="absolute -top-0.5 left-1/2 block size-3 -translate-x-1/2 rounded-full bg-on-studio ring-2 ring-studio" />
          </div>
        )}
      </div>

      <div id={descId} className="mt-1.5 flex items-center justify-between font-mono text-xs text-muted tabular">
        <span>0:00</span>
        {scrubbable && playhead !== null && (
          <span className="text-ink">{formatTimecode(playhead)}</span>
        )}
        <span>{duration > 0 ? formatTimecode(duration) : "--:--"}</span>
      </div>

      {duration > 0 && pins.length > 0 && (
        <div role="group" aria-label="Jump to a moment" className="scroll-thin mt-2 hidden gap-1 overflow-x-auto pb-1 pointer-coarse:flex">
          {pins.map((pin) => (
            <button
              key={pin.id}
              type="button"
              aria-label={`${pin.label} at ${formatTimecode(pin.sec)}`}
              onClick={() => onPinSelect?.(pin)}
              className="flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-[var(--radius-control)] bg-studio px-3 font-mono text-xs text-on-studio tabular active:scale-[0.97]"
            >
              <PinMark tone={pin.tone} className="size-2" />
              {formatTimecode(pin.sec)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function PinMark({ tone, className }: { tone?: StripPin["tone"]; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("block rotate-45 rounded-[1px] ring-2 ring-studio", tone === "clip" ? "bg-on-studio" : "bg-studio-bar", className)}
    />
  );
}
