"use client";

import { Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { StyleChips } from "./StyleChips";

/** Pick a different tone, audience or voice and write all five formats again from the same source. */
export function RestyleSheet({
  open,
  onOpenChange,
  onApply,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApply: () => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent title="Write it again" description="Same video, a different style.">
        <div className="space-y-5">
          <StyleChips />
          <p className="rounded-[var(--radius-control)] border bg-warn-soft p-3 text-sm text-warn">
            This replaces all five formats, including any edits you made. Copy anything you want to keep first.
          </p>
          <Button
            variant="primary"
            size="lg"
            className="w-full"
            onClick={() => {
              onOpenChange(false);
              onApply();
            }}
          >
            <Wand2 /> Rewrite everything
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
