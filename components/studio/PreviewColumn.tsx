"use client";

import { LinkedInPreview, NewsletterPreview, XPostPreview } from "@/components/previews/PostPreviews";
import { formatTimecode } from "@/lib/format";
import type { Campaign } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { ChannelId } from "./ChannelTabs";

interface PreviewColumnProps {
  campaign: Campaign;
  channel: ChannelId;
  displayName: string;
  numbered: boolean;
  activeSec: number | null;
  onJump: (sec: number) => void;
}

const handleFor = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 15) || "yourhandle";

export function PreviewColumn({ campaign, channel, displayName, numbered, activeSec, onJump }: PreviewColumnProps) {
  const name = displayName.trim() || "Your Name";

  return (
    <section aria-label="Preview" className="space-y-3">
      <h2 className="text-sm font-semibold text-muted">
        {channel === "x" && "How the thread will look"}
        {channel === "linkedin" && "How the post will look in the feed"}
        {channel === "newsletter" && "How the email will look"}
        {(channel === "clips" || channel === "hooks") && "Where it was said"}
      </h2>

      {channel === "x" &&
        (campaign.thread.length === 0 ? (
          <Empty />
        ) : (
          campaign.thread.map((p, i) => (
            <XPostPreview
              key={i}
              text={p.text}
              index={i}
              total={campaign.thread.length}
              name={name}
              handle={handleFor(name)}
              sourceSec={p.sourceSec}
              onSourceClick={onJump}
              numbered={numbered}
            />
          ))
        ))}

      {channel === "linkedin" &&
        (campaign.linkedin ? <LinkedInPreview text={campaign.linkedin} name={name} headline="Your headline" /> : <Empty />)}

      {channel === "newsletter" && (campaign.newsletter ? <NewsletterPreview text={campaign.newsletter} /> : <Empty />)}

      {(channel === "clips" || channel === "hooks") && <TranscriptWindow campaign={campaign} activeSec={activeSec} onJump={onJump} />}
    </section>
  );
}

function Empty() {
  return <p className="rounded-[var(--radius-surface)] border border-dashed p-6 text-center text-sm text-muted">The preview appears as soon as there is text.</p>;
}

function TranscriptWindow({ campaign, activeSec, onJump }: { campaign: Campaign; activeSec: number | null; onJump: (sec: number) => void }) {
  const segments = campaign.transcript ?? [];
  if (segments.length === 0 || campaign.hasTiming === false) {
    return <p className="rounded-[var(--radius-surface)] border border-dashed p-6 text-center text-sm text-muted">This source has no timestamps.</p>;
  }
  const target = activeSec ?? segments[0].sec;
  const nearestIdx = segments.reduce((best, s, i) => (Math.abs(s.sec - target) < Math.abs(segments[best].sec - target) ? i : best), 0);
  const from = Math.max(0, nearestIdx - 3);
  const slice = segments.slice(from, from + 9);

  return (
    <ol className="divide-y rounded-[var(--radius-surface)] border bg-surface text-sm">
      {slice.map((s) => (
        <li key={s.sec}>
          <button
            type="button"
            onClick={() => onJump(s.sec)}
            className={cn("flex w-full gap-3 px-3 py-2.5 text-left hover:bg-sage/50", s.sec === segments[nearestIdx].sec && "bg-accent-soft")}
          >
            <span className="w-12 shrink-0 font-mono text-xs tabular text-muted">{formatTimecode(s.sec)}</span>
            <span className="reading text-[0.95rem]">{s.text}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}
