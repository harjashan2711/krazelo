"use client";

import { ExternalLink } from "lucide-react";
import { SourceStrip, type StripPin } from "@/components/SourceStrip";
import { formatTimecode } from "@/lib/format";
import type { Campaign, SourceOrigin } from "@/lib/types";
import { nearestSegment } from "@/lib/verification";

const ORIGIN_LABEL: Record<SourceOrigin, string> = {
  cache: "Saved transcript",
  captions: "YouTube captions",
  supadata: "Transcript service",
  gemini: "Transcribed from the audio",
  paste: "Pasted transcript",
};

export function buildPins(campaign: Campaign): StripPin[] {
  return [
    ...campaign.thread
      .filter((p) => typeof p.sourceSec === "number")
      .map((p, i) => ({ id: `thread-${i}`, sec: p.sourceSec as number, label: `Thread post ${i + 1}`, tone: "post" as const })),
    ...campaign.clips.map((c, i) => ({ id: `clip-${i}`, sec: c.startSec, label: `Clip: ${c.headline}`, tone: "clip" as const })),
  ];
}

interface SourceInfoProps {
  campaign: Campaign;
  live: boolean;
  activeSec: number | null;
  onActiveSec: (sec: number) => void;
  onPinSelect: (pin: StripPin) => void;
}

export function SourceInfo({ campaign, live, activeSec, onActiveSec, onPinSelect }: SourceInfoProps) {
  const excerpt =
    activeSec !== null && campaign.transcript ? nearestSegment(activeSec, campaign.transcript) : null;
  const isVideo = /^[A-Za-z0-9_-]{11}$/.test(campaign.videoId);

  return (
    <section aria-label="Source" className="space-y-3 rounded-[var(--radius-surface)] border bg-surface p-4">
      <div>
        <h2 className="line-clamp-2 font-semibold leading-snug">{campaign.videoTitle || "Reading the source…"}</h2>
        <p className="mt-0.5 text-sm text-muted">
          {campaign.videoAuthor}
          {campaign.origin && ` · ${ORIGIN_LABEL[campaign.origin]}`}
        </p>
      </div>

      {campaign.usedShowNotesOnly && (
        <p role="note" className="rounded-[var(--radius-control)] bg-warn-soft p-2.5 text-sm text-warn">
          No transcript was available, so these posts come from the video description only and may be thin. Paste the
          transcript for better results.
        </p>
      )}
      {campaign.origin === "gemini" && (
        <p role="note" className="rounded-[var(--radius-control)] bg-warn-soft p-2.5 text-sm text-warn">
          This video had no captions, so the audio was transcribed. Names and numbers can be misheard; check them.
        </p>
      )}

      {campaign.timeline ? (
        <SourceStrip
          timeline={campaign.timeline}
          pins={buildPins(campaign)}
          playhead={activeSec}
          onScrub={onActiveSec}
          onPinSelect={onPinSelect}
          live={live}
          label="Source timeline. Drag to read what was said at any moment."
          heightClass="h-20"
        />
      ) : (
        <SourceStrip live={live} label="Source timeline, not available for this source" heightClass="h-14" />
      )}

      {excerpt && (
        <div className="settle rounded-[var(--radius-control)] bg-sage/50 p-3">
          <p className="flex items-center justify-between gap-2 text-sm text-muted">
            <span>
              You said, at <span className="font-mono tabular text-ink">{formatTimecode(excerpt.sec)}</span>
            </span>
            {isVideo && (
              <a
                href={`https://www.youtube.com/watch?v=${campaign.videoId}&t=${excerpt.sec}s`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 text-accent underline-offset-4 hover:underline"
              >
                Open on YouTube <ExternalLink className="size-3.5" aria-hidden="true" />
              </a>
            )}
          </p>
          <p className="reading mt-1 text-[0.95rem]">“{excerpt.text}”</p>
        </div>
      )}
    </section>
  );
}
