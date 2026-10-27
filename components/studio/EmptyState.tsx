"use client";

import { Button } from "@/components/ui/button";

// Public talks with captions, used as one-click starting points. Titles and channels were checked
// against YouTube's oEmbed data; no thumbnails are hotlinked.
const PRESETS = [
  {
    id: "eIho2S0ZahI",
    title: "How to speak so that people want to listen",
    channel: "TED, Julian Treasure",
    note: "About 10 minutes",
  },
  {
    id: "CBYhVcO4WgI",
    title: "How to start a startup, lecture 1",
    channel: "YC Root Access, Sam Altman and Dustin Moskovitz",
    note: "A full-length lecture, good for testing long videos",
  },
];

export function EmptyState({ onPreset, onSample }: { onPreset: (url: string) => void; onSample: () => void }) {
  return (
    <div className="mx-auto max-w-[760px] py-6">
      <h1 className="heading text-[clamp(1.9rem,3.6vw,2.75rem)]">Paste a link. The first post types out in seconds.</h1>
      <p className="mt-3 max-w-[56ch] text-muted">
        Your thread, LinkedIn post, hooks, clip quotes and newsletter stream in side by side, so you can start editing
        before the rest finishes.
      </p>

      <h2 className="mt-9 text-sm font-semibold text-muted">Or start from a public talk</h2>
      <ul className="mt-3 divide-y rounded-[var(--radius-surface)] border bg-surface">
        {PRESETS.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => onPreset(`https://www.youtube.com/watch?v=${p.id}`)}
              className="block w-full rounded-[var(--radius-surface)] px-4 py-3 text-left hover:bg-sage/50"
            >
              <span className="block font-medium leading-snug">{p.title}</span>
              <span className="mt-0.5 block text-sm text-muted">
                {p.channel} · {p.note}
              </span>
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-8 rounded-[var(--radius-surface)] bg-sage/60 p-4">
        <p className="text-sm">Want to see the editor first? Load a finished example, with no waiting and no AI call.</p>
        <Button variant="outline" size="sm" className="mt-2" onClick={onSample}>
          Load the sample output
        </Button>
      </div>
    </div>
  );
}
