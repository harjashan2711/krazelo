"use client";

import { History, Search } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import type { Campaign } from "@/lib/types";
import { RecentList } from "./RecentList";

/** Past videos live in a side sheet, out of the way of the work in progress. */
export function HistorySheet({
  items,
  activeId,
  open,
  onOpenChange,
  onOpen,
  onDelete,
  onClear,
}: {
  items: Campaign[];
  activeId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpen: (c: Campaign) => void;
  onDelete: (id: string) => void;
  onClear: () => void;
}) {
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  const needle = query.trim().toLowerCase();
  const shown = needle
    ? items.filter((c) => `${c.videoTitle} ${c.videoAuthor}`.toLowerCase().includes(needle))
    : items;

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setQuery("");
      }}
    >
      <SheetTrigger render={<Button variant="quiet" size="sm" />}>
        <History /> <span className="max-sm:sr-only">History</span>
        {items.length > 0 && <span className="rounded-full bg-sage px-1.5 py-0.5 text-xs tabular text-ink">{items.length}</span>}
      </SheetTrigger>
      <SheetContent title="History" description="Finished posts are saved in this browser." initialFocus={searchRef}>
        {items.length > 0 && (
          <label className="relative mb-4 block">
            <span className="sr-only">Search history</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by title or channel"
              className="h-10 w-full rounded-[var(--radius-control)] border bg-surface pl-9 pr-3 text-sm placeholder:text-muted focus:border-accent"
            />
          </label>
        )}
        <RecentList
          items={shown}
          activeId={activeId}
          emptyText={needle ? "Nothing in your history matches that." : undefined}
          onOpen={(c) => {
            onOpen(c);
            onOpenChange(false);
          }}
          onDelete={onDelete}
          onClear={onClear}
        />
      </SheetContent>
    </Sheet>
  );
}
