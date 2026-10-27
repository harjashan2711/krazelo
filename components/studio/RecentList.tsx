"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Campaign } from "@/lib/types";
import { cn } from "@/lib/utils";

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export function RecentList({
  items,
  activeId,
  onOpen,
  onDelete,
  onClear,
  emptyText = "Finished posts are saved here, in this browser.",
}: {
  emptyText?: string;
  items: Campaign[];
  activeId?: string;
  onOpen: (c: Campaign) => void;
  onDelete: (id: string) => void;
  onClear: () => void;
}) {
  if (items.length === 0) {
    return (
      <p className="rounded-[var(--radius-surface)] border border-dashed p-6 text-center text-sm text-muted">
        {emptyText}
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <ul className="space-y-1.5">
        {items.map((c) => (
          <li key={c.id} className="group relative">
            <button
              type="button"
              onClick={() => onOpen(c)}
              className={cn(
                "card card-interactive w-full p-3.5 pr-11 text-left",
                c.id === activeId && "border-accent"
              )}
            >
              <span className="line-clamp-2 text-sm font-medium leading-snug">{c.videoTitle || "Untitled"}</span>
              <span className="mt-0.5 block text-xs text-muted">{when(c.createdAt)}</span>
            </button>
            <Button
              variant="danger"
              size="icon-sm"
              className="absolute right-1.5 top-1.5 [@media(hover:hover)]:opacity-0 focus-visible:opacity-100 group-hover:opacity-100"
              aria-label={`Delete ${c.videoTitle || "this item"}`}
              onClick={() => onDelete(c.id)}
            >
              <Trash2 />
            </Button>
          </li>
        ))}
      </ul>
      <Button variant="quiet" size="sm" onClick={onClear}>
        Clear all history
      </Button>
    </div>
  );
}
