"use client";

import { Copy, Download, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SectionState } from "@/hooks/useGeneration";
import { clipsToSrt, countXCharacters, formatTimecode, LINKEDIN_FOLD, X_LIMIT } from "@/lib/format";
import { downloadText } from "@/lib/download";
import type { Campaign, SectionId, Verification } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EditableBlock } from "./EditableBlock";

export interface PanelProps {
  campaign: Campaign;
  section: SectionState;
  voiceSample: string;
  running: boolean;
  onEdit: (update: (c: Campaign) => Campaign) => void;
  onRegenerate: () => void;
  onCopied: (label: string) => void;
  onJump: (sec: number) => void;
}

const VERDICT_STYLE: Record<Verification, string> = {
  Verified: "bg-ok-soft text-ok",
  Paraphrased: "bg-warn-soft text-warn",
  "Not found": "bg-live/15 text-live",
};

function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="space-y-2.5 rounded-[var(--radius-surface)] border bg-surface p-4" aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => (
        <div
          key={i}
          className="pulse-live h-3.5 rounded-full bg-sage"
          style={{ width: `${92 - i * 14}%`, animationDelay: `${i * 140}ms` }}
        />
      ))}
    </div>
  );
}

export function PanelShell({
  id,
  title,
  note,
  props,
  actions,
  hasContent,
  children,
}: {
  id: SectionId;
  title: string;
  note: string;
  props: Pick<PanelProps, "section" | "running" | "onRegenerate">;
  actions?: React.ReactNode;
  hasContent: boolean;
  children: React.ReactNode;
}) {
  const { section, running, onRegenerate } = props;
  return (
    <section aria-labelledby={`panel-${id}-title`} className="space-y-3">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div>
          <h2 id={`panel-${id}-title`} className="text-lg font-semibold">
            {title}
          </h2>
          <p className="text-sm text-muted">{note}</p>
        </div>
        <div className="flex items-center gap-1.5">
          {section.status === "waiting" && <span className="text-sm text-muted">Waiting for the model…</span>}
          {section.status === "writing" && (
            <span className="flex items-center gap-1.5 text-sm text-muted" role="status">
              <span className="pulse-live size-2 rounded-full bg-live" aria-hidden="true" /> Writing
            </span>
          )}
          {actions}
          <Button variant="quiet" size="sm" disabled={running} onClick={onRegenerate}>
            <RotateCw /> {hasContent ? "Regenerate" : "Try again"}
          </Button>
        </div>
      </header>

      {section.status === "error" && (
        <p role="alert" className="rounded-[var(--radius-surface)] border border-live/40 bg-live/10 px-4 py-3 text-sm">
          {section.error ?? "This section could not be generated."}
        </p>
      )}
      {section.status === "waiting" && !hasContent ? <Skeleton lines={id === "linkedin" ? 5 : 3} /> : children}
    </section>
  );
}

function TimeChip({ sec, onJump }: { sec: number; onJump: (sec: number) => void }) {
  return (
    <button
      type="button"
      onClick={() => onJump(sec)}
      className="rounded-full bg-accent-soft px-2 py-0.5 font-mono text-xs tabular text-accent hover:brightness-95"
      title="Show this moment in the source"
    >
      Said at {formatTimecode(sec)}
    </button>
  );
}

// --- X thread -------------------------------------------------------------------------

export function ThreadPanel(props: PanelProps & { numbered: boolean; onNumbered: (v: boolean) => void }) {
  const { campaign, section, voiceSample, numbered, onNumbered, onEdit, onCopied, onJump } = props;
  const writing = section.status === "writing";
  const total = campaign.thread.length;

  const copyAll = async () => {
    const text = campaign.thread.map((p, i) => (numbered ? `${i + 1}/${total} ${p.text}` : p.text)).join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      onCopied("Thread");
    } catch {
      /* The clipboard can be blocked; the per-post buttons report that case. */
    }
  };

  return (
    <PanelShell
      id="thread"
      title="X thread"
      note="Each post is shown the way X counts it."
      props={props}
      hasContent={total > 0}
      actions={
        total > 0 && !writing ? (
          <>
            <label className="mr-1 flex items-center gap-1.5 whitespace-nowrap text-sm text-muted">
              <input type="checkbox" checked={numbered} onChange={(e) => onNumbered(e.target.checked)} className="size-4 accent-[var(--accent)]" />
              Number posts
            </label>
            <Button variant="outline" size="sm" onClick={copyAll}>
              <Copy /> Copy thread
            </Button>
          </>
        ) : null
      }
    >
      <div className="space-y-3">
        {campaign.thread.map((post, i) => {
          const shown = numbered && total > 1 ? `${i + 1}/${total} ${post.text}` : post.text;
          const count = countXCharacters(shown);
          const isLast = i === total - 1;
          return (
            <EditableBlock
              key={i}
              label={`Post ${i + 1}`}
              kind="x"
              value={post.text}
              voiceSample={voiceSample}
              writing={writing && isLast}
              onCopied={onCopied}
              onChange={(text) =>
                onEdit((c) => ({ ...c, thread: c.thread.map((p, j) => (j === i ? { ...p, text } : p)) }))
              }
              header={
                <>
                  <span className="font-semibold">Post {i + 1}</span>
                  <span className="text-muted">of {total}</span>
                  {typeof post.sourceSec === "number" && <TimeChip sec={post.sourceSec} onJump={onJump} />}
                </>
              }
              meter={
                <span className={cn("font-mono text-xs tabular", count > X_LIMIT ? "font-medium text-live" : "text-muted")}>
                  {count}/{X_LIMIT}
                </span>
              }
            />
          );
        })}
      </div>
    </PanelShell>
  );
}

// --- LinkedIn --------------------------------------------------------------------------

export function LinkedInPanel(props: PanelProps) {
  const { campaign, section, voiceSample, onEdit, onCopied } = props;
  const text = campaign.linkedin;
  const opening = text.split("\n").slice(0, 2).join(" ").length;
  const writing = section.status === "writing";

  return (
    <PanelShell
      id="linkedin"
      title="LinkedIn post"
      note={`LinkedIn cuts the feed preview at about ${LINKEDIN_FOLD} characters.`}
      props={props}
      hasContent={text.length > 0}
    >
      {(text || writing) && (
        <EditableBlock
          label="LinkedIn post"
          kind="linkedin"
          value={text}
          voiceSample={voiceSample}
          writing={writing}
          minRows={10}
          textClassName="reading text-[1.02rem]"
          onCopied={onCopied}
          onChange={(linkedin) => onEdit((c) => ({ ...c, linkedin }))}
          header={<span className="font-semibold">Post</span>}
          meter={
            <span className="font-mono text-xs tabular text-muted">
              {text.length} characters
              {text.length > LINKEDIN_FOLD && (
                <>
                  {" · "}
                  <span className={cn(opening > 200 && "text-warn")}>opening {opening}/200</span>
                </>
              )}
            </span>
          }
        />
      )}
    </PanelShell>
  );
}

// --- Clip moments ---------------------------------------------------------------------

export function ClipsPanel(props: PanelProps) {
  const { campaign, section, onCopied, onJump } = props;
  const clips = campaign.clips;
  const writing = section.status === "writing";

  return (
    <PanelShell
      id="clips"
      title="Clip moments"
      note="Each quote is checked against the real transcript once it is complete."
      props={props}
      hasContent={clips.length > 0}
      actions={
        clips.length > 0 && !writing ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => downloadText(`scriptmatrix-clips-${campaign.videoId}.srt`, clipsToSrt(campaign), "text/plain")}
          >
            <Download /> Download .srt
          </Button>
        ) : null
      }
    >
      <ul className="space-y-3">
        {clips.map((clip, i) => (
          <li key={i} className="rounded-[var(--radius-surface)] border bg-surface p-4">
            <div className="flex flex-wrap items-center gap-2">
              {campaign.hasTiming !== false && (
                <button
                  type="button"
                  onClick={() => onJump(clip.startSec)}
                  className="rounded-full bg-accent-soft px-2 py-0.5 font-mono text-xs tabular text-accent hover:brightness-95"
                >
                  {formatTimecode(clip.startSec)}
                </button>
              )}
              <h3 className="font-semibold">{clip.headline}</h3>
              <span className="ml-auto flex items-center gap-1">
                {!writing && (
                  <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", VERDICT_STYLE[clip.verification])}>
                    {clip.verification}
                  </span>
                )}
                <CopyButton text={clip.quote} label={`Quote ${i + 1}`} onCopied={onCopied} />
              </span>
            </div>
            <blockquote className="reading mt-2 text-[1.02rem]">“{clip.quote}”</blockquote>
            {!writing && clip.verification === "Not found" && (
              <p className="mt-2 text-sm text-live">These words are not in the transcript. Do not post this as a quote.</p>
            )}
          </li>
        ))}
      </ul>
    </PanelShell>
  );
}

// --- Hooks -------------------------------------------------------------------------------

export function HooksPanel(props: PanelProps) {
  const { campaign, section, voiceSample, onEdit, onCopied } = props;
  const writing = section.status === "writing";

  return (
    <PanelShell
      id="hooks"
      title="Opening hooks"
      note="Five different ways in. Use one as the first line of any post."
      props={props}
      hasContent={campaign.hooks.length > 0 || campaign.thesis.length > 0}
    >
      <div className="space-y-3">
        {campaign.thesis && (
          <div className="rounded-[var(--radius-surface)] bg-sage/60 p-4">
            <h3 className="text-sm font-semibold text-muted">Core thesis</h3>
            <p className={cn("reading mt-1 text-[1.02rem]", writing && campaign.hooks.length === 0 && "writing")}>{campaign.thesis}</p>
          </div>
        )}
        {campaign.hooks.map((h, i) => (
          <EditableBlock
            key={i}
            label={`${h.angle} hook`}
            kind="x"
            value={h.hook}
            voiceSample={voiceSample}
            writing={writing && i === campaign.hooks.length - 1}
            onCopied={onCopied}
            onChange={(hook) => onEdit((c) => ({ ...c, hooks: c.hooks.map((x, j) => (j === i ? { ...x, hook } : x)) }))}
            header={<span className="font-semibold">{h.angle}</span>}
          />
        ))}
      </div>
    </PanelShell>
  );
}

// --- Newsletter ---------------------------------------------------------------------------

export function NewsletterPanel(props: PanelProps) {
  const { campaign, section, voiceSample, onEdit, onCopied } = props;
  const writing = section.status === "writing";

  return (
    <PanelShell
      id="newsletter"
      title="Newsletter"
      note="A subject line, a short dispatch and three takeaways."
      props={props}
      hasContent={campaign.newsletter.length > 0}
    >
      {(campaign.newsletter || writing) && (
        <EditableBlock
          label="Newsletter"
          kind="linkedin"
          value={campaign.newsletter}
          voiceSample={voiceSample}
          writing={writing}
          minRows={8}
          textClassName="reading text-[1.02rem]"
          onCopied={onCopied}
          onChange={(newsletter) => onEdit((c) => ({ ...c, newsletter }))}
          header={<span className="font-semibold">Dispatch</span>}
        />
      )}
    </PanelShell>
  );
}

function CopyButton({ text, label, onCopied }: { text: string; label: string; onCopied: (label: string) => void }) {
  return (
    <Button
      variant="quiet"
      size="sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          onCopied(label);
        } catch {
          /* Clipboard blocked: nothing else to do for a one-line quote. */
        }
      }}
    >
      <Copy /> <span className="max-sm:sr-only">Copy</span>
    </Button>
  );
}
