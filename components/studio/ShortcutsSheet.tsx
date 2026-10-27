"use client";

import { Sheet, SheetContent } from "@/components/ui/sheet";

const SHORTCUTS: Array<{ keys: string[]; does: string }> = [
  { keys: ["Ctrl", "Enter"], does: "Write my posts (Cmd on a Mac)" },
  { keys: ["Ctrl", "K"], does: "Search your history (Cmd on a Mac)" },
  { keys: ["1", "–", "6"], does: "Switch tab: week plan, X, LinkedIn, newsletter, hooks, clips" },
  { keys: ["N"], does: "Start a new video" },
  { keys: ["?"], does: "Show this list" },
];

export function ShortcutsSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent title="Keyboard shortcuts" description="Number keys and N work when you are not typing in a box.">
        <dl className="space-y-4">
          {SHORTCUTS.map((s) => (
            <div key={s.does} className="flex items-start justify-between gap-4">
              <dd className="order-2 text-right text-sm text-muted">{s.does}</dd>
              <dt className="order-1 flex shrink-0 items-center gap-1">
                {s.keys.map((k, i) =>
                  k === "–" ? (
                    <span key={i} className="text-muted" aria-label="to">
                      {k}
                    </span>
                  ) : (
                    <kbd key={i} className="min-w-7 rounded-[6px] border bg-sage px-2 py-1 text-center font-mono text-xs">
                      {k}
                    </kbd>
                  )
                )}
              </dt>
            </div>
          ))}
        </dl>
      </SheetContent>
    </Sheet>
  );
}
