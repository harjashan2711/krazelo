"use client";

import { useRef } from "react";
import type { SectionState } from "@/hooks/useGeneration";
import type { SectionId } from "@/lib/types";
import { cn } from "@/lib/utils";

export type ChannelId = "week" | "x" | "linkedin" | "clips" | "hooks" | "newsletter";

/** `section` is null for the week plan, which is built from all the others. */
export const CHANNELS: Array<{ id: ChannelId; label: string; section: SectionId | null }> = [
  { id: "week", label: "Week plan", section: null },
  { id: "x", label: "X thread", section: "thread" },
  { id: "linkedin", label: "LinkedIn", section: "linkedin" },
  { id: "newsletter", label: "Newsletter", section: "newsletter" },
  { id: "hooks", label: "Hooks", section: "hooks" },
  { id: "clips", label: "Clips", section: "clips" },
];

export function ChannelTabs({
  active,
  onChange,
  sections,
}: {
  active: ChannelId;
  onChange: (id: ChannelId) => void;
  sections: Record<SectionId, SectionState>;
}) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    const last = CHANNELS.length - 1;
    const next =
      e.key === "ArrowRight" ? (index === last ? 0 : index + 1)
      : e.key === "ArrowLeft" ? (index === 0 ? last : index - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : null;
    if (next === null) return;
    e.preventDefault();
    const id = CHANNELS[next].id;
    onChange(id);
    refs.current[id]?.focus();
  };

  return (
    // The right-edge fade tells narrow screens the row scrolls instead of clipping a label mid-word.
    <div
      role="tablist"
      aria-label="Post formats"
      className="flex gap-1 overflow-x-auto scroll-thin rounded-[calc(var(--radius-surface)-2px)] border bg-sage/70 p-1 max-sm:[mask-image:linear-gradient(to_right,#000_88%,transparent)]"
    >
      {CHANNELS.map((ch, i) => {
        // The week plan is "writing" while any section is, and ready once none are.
        const status = ch.section
          ? sections[ch.section].status
          : Object.values(sections).some((s) => s.status === "writing" || s.status === "waiting")
            ? "waiting"
            : "done";
        const selected = ch.id === active;
        return (
          <button
            key={ch.id}
            ref={(el) => {
              refs.current[ch.id] = el;
            }}
            id={`tab-${ch.id}`}
            role="tab"
            type="button"
            aria-selected={selected}
            aria-controls="channel-panel"
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(ch.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-[calc(var(--radius-control)-1px)] px-4 py-2 text-sm font-medium",
              selected ? "bg-surface text-ink shadow-[var(--shadow-raised)] ring-1 ring-[color-mix(in_oklab,var(--ink)_10%,transparent)]" : "text-muted hover:text-ink"
            )}
          >
            {ch.label}
            {status === "writing" && <span className="pulse-live size-1.5 rounded-full bg-accent" aria-label="writing" />}
            {status === "waiting" && <span className="size-1.5 rounded-full bg-muted/50" aria-label="waiting" />}
            {status === "error" && <span className="size-1.5 rounded-full bg-live" aria-label="failed" />}
          </button>
        );
      })}
    </div>
  );
}
