"use client";

import { History } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import type { Campaign } from "@/lib/types";
import { RecentList } from "./RecentList";

/** Past videos live in a side sheet, out of the way of the work in progress. */
export function HistorySheet({
  items,
  activeId,
  onOpen,
  onDelete,
  onClear,
}: {
  items: Campaign[];
  activeId?: string;
  onOpen: (c: Campaign) => void;
  onDelete: (id: string) => void;
  onClear: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button variant="quiet" size="sm" />}>
        <History /> <span className="max-sm:sr-only">History</span>
        {items.length > 0 && <span className="rounded-full bg-sage px-1.5 py-0.5 text-xs tabular text-ink">{items.length}</span>}
      </SheetTrigger>
      <SheetContent title="History" description="Finished posts are saved in this browser.">
        <RecentList
          items={items}
          activeId={activeId}
          onOpen={(c) => {
            onOpen(c);
            setOpen(false);
          }}
          onDelete={onDelete}
          onClear={onClear}
        />
      </SheetContent>
    </Sheet>
  );
}
