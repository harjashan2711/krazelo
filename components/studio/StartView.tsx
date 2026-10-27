"use client";

import { ArrowUpRight, Sparkles } from "lucide-react";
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
    note: "Full-length lecture",
  },
];

/** Everything under the input on the empty studio: a talk to try, and a finished example to explore. */
export function StartView({
  children,
  onPreset,
  onSample,
}: {
  /** The input card, so it sits between the heading and the shortcuts. */
  children: React.ReactNode;
  onPreset: (url: string) => void;
  onSample: () => void;
}) {
  return (
    <div className="relative isolate overflow-hidden">
      <div className="aurora" aria-hidden="true" />
      <div className="relative z-10 mx-auto w-full max-w-[760px] px-4 pb-16 pt-12 sm:px-6 sm:pt-20">
        <h1 className="display rise text-center text-[clamp(2.4rem,6vw,4rem)] text-fade" style={{ ["--i" as string]: 0 }}>
          What are we writing from?
        </h1>
        <p className="rise mx-auto mt-4 max-w-[46ch] text-center text-lg text-muted" style={{ ["--i" as string]: 1 }}>
          Paste a YouTube link. The first post starts typing in a few seconds, and you can edit while the rest arrives.
        </p>

        <div className="rise mt-9" style={{ ["--i" as string]: 2 }}>
          {children}
        </div>

        <div className="rise mt-10" style={{ ["--i" as string]: 3 }}>
          <h2 className="px-1 text-sm font-medium text-muted">No link handy? Try a public talk</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {PRESETS.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => onPreset(`https://www.youtube.com/watch?v=${p.id}`)}
                  className="card card-interactive group flex h-full w-full flex-col items-start p-4 text-left"
                >
                  <span className="flex w-full items-start justify-between gap-3">
                    <span className="font-medium leading-snug">{p.title}</span>
                    <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-muted transition-colors group-hover:text-accent" aria-hidden="true" />
                  </span>
                  <span className="mt-1.5 text-sm text-muted">
                    {p.channel} · {p.note}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-sm text-muted">
            <span>Just want to look around?</span>
            <Button variant="outline" size="sm" onClick={onSample}>
              <Sparkles /> Load the sample output
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
