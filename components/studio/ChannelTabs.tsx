"use client";

import { Plus } from "lucide-react";
import { useRef, useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { SectionState } from "@/hooks/useGeneration";
import { EXTRA_INFO } from "@/lib/formats";
import { EXTRA_IDS, type Campaign, type ExtraId, type SectionId } from "@/lib/types";
import { cn } from "@/lib/utils";

export type ChannelId = "week" | "x" | "linkedin" | "clips" | "hooks" | "newsletter" | ExtraId;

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
  extras,
  campaign,
  canAdd,
  onAddFormat,
  flagCounts = {},
}: {
  active: ChannelId;
  onChange: (id: ChannelId) => void;
  sections: Record<SectionId, SectionState>;
  extras: Record<ExtraId, SectionState>;
  campaign: Campaign;
  /** Whether there is a source to write another format from. */
  canAdd: boolean;
  onAddFormat: (id: ExtraId) => void;
  /** Lines in each tab that need a look. */
  flagCounts?: Partial<Record<ChannelId, number>>;
}) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [menuOpen, setMenuOpen] = useState(false);

  // A format added on request gets a tab once it exists or is being written.
  const present = EXTRA_IDS.filter((id) => extras[id].status !== "idle" || Boolean(campaign.extras?.[id]));
  const missing = EXTRA_IDS.filter((id) => !present.includes(id));
  const tabs: Array<{ id: ChannelId; label: string; status: SectionState["status"] }> = [
    ...CHANNELS.map((ch) => ({
      id: ch.id,
      label: ch.label,
      // The week plan is "waiting" while any section is still being written, and ready once none are.
      status: ch.section
        ? sections[ch.section].status
        : Object.values(sections).some((s) => s.status === "writing" || s.status === "waiting")
          ? ("waiting" as const)
          : ("done" as const),
    })),
    ...present.map((id) => ({ id: id as ChannelId, label: EXTRA_INFO[id].tab, status: extras[id].status })),
  ];

  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    const last = tabs.length - 1;
    const next =
      e.key === "ArrowRight" ? (index === last ? 0 : index + 1)
      : e.key === "ArrowLeft" ? (index === 0 ? last : index - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : null;
    if (next === null) return;
    e.preventDefault();
    const id = tabs[next].id;
    onChange(id);
    refs.current[id]?.focus();
  };

  return (
    <div className="flex items-center gap-1.5">
      {/* The right-edge fade tells narrow screens the row scrolls instead of clipping a label mid-word. */}
      <div
        role="tablist"
        aria-label="Post formats"
        className="flex min-w-0 gap-1 overflow-x-auto scroll-thin rounded-[calc(var(--radius-surface)-2px)] border bg-sage/70 p-1 max-sm:[mask-image:linear-gradient(to_right,#000_88%,transparent)]"
      >
        {tabs.map((tab, i) => {
          const selected = tab.id === active;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                refs.current[tab.id] = el;
              }}
              id={`tab-${tab.id}`}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-controls="channel-panel"
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(tab.id)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-[calc(var(--radius-control)-1px)] px-4 py-2 text-sm font-medium",
                selected
                  ? "bg-surface text-ink shadow-[var(--shadow-raised)] ring-1 ring-[color-mix(in_oklab,var(--ink)_10%,transparent)]"
                  : "text-muted hover:text-ink"
              )}
            >
              {tab.label}
              {(flagCounts[tab.id] ?? 0) > 0 && (
                <span
                  className="grid min-w-4 place-items-center rounded-full bg-warn-soft px-1 font-mono text-[0.7rem] leading-4 text-warn"
                  aria-label={`${flagCounts[tab.id]} ${flagCounts[tab.id] === 1 ? "line needs" : "lines need"} a look`}
                >
                  {flagCounts[tab.id]}
                </span>
              )}
              {tab.status === "writing" && <span className="pulse-live size-1.5 rounded-full bg-accent" aria-label="writing" />}
              {tab.status === "waiting" && <span className="size-1.5 rounded-full bg-muted/50" aria-label="waiting" />}
              {tab.status === "error" && <span className="size-1.5 rounded-full bg-live" aria-label="failed" />}
            </button>
          );
        })}
      </div>

      {canAdd && missing.length > 0 && (
        <Popover open={menuOpen} onOpenChange={setMenuOpen}>
          <PopoverTrigger
            aria-label="Add a format"
            className="flex h-[2.9rem] shrink-0 items-center gap-1.5 rounded-[calc(var(--radius-surface)-2px)] border border-dashed px-3 text-sm font-medium text-muted hover:border-[color-mix(in_oklab,var(--ink)_28%,var(--line))] hover:text-ink"
          >
            <Plus className="size-4" aria-hidden="true" /> <span className="max-sm:sr-only">Add a format</span>
          </PopoverTrigger>
          <PopoverContent align="end">
            <p className="px-3 pb-1 pt-2 text-sm text-muted">Written from the same video, in a few seconds.</p>
            <div role="menu" aria-label="Formats you can add">
              {missing.map((id) => (
                <button
                  key={id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onAddFormat(id);
                  }}
                  className="block w-full rounded-[var(--radius-control)] px-3 py-2.5 text-left hover:bg-sage"
                >
                  <span className="block text-sm font-medium">{EXTRA_INFO[id].label}</span>
                  <span className="block text-sm text-muted">{EXTRA_INFO[id].blurb}</span>
                </button>
              ))}
            </div>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}
