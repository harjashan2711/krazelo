"use client";

import { Copy, Download, ExternalLink, ImageDown, RotateCw } from "lucide-react";
import { useSyncExternalStore } from "react";
import { handleFor } from "@/components/previews/PostPreviews";
import { Button } from "@/components/ui/button";
import type { SectionState } from "@/hooks/useGeneration";
import { clipsToSrt, countXCharacters, formatTimecode, LINKEDIN_FOLD, slugify, threadForCopy, X_LIMIT } from "@/lib/format";
import { copyToClipboard, downloadBlob, downloadText } from "@/lib/download";
import { renderQuoteCard } from "@/lib/quote-card";
import { firstThreadPost, shareToLinkedIn, shareToX } from "@/lib/share";
import { DEFAULT_PREFS, prefsStore, updatePrefs } from "@/lib/storage";
import type { Campaign, ClipMoment, FormatId, Verification } from "@/lib/types";
import { cn } from "@/lib/utils";
import { nearestSegment } from "@/lib/verification";
import { EditableBlock } from "./EditableBlock";

export interface PanelProps {
  campaign: Campaign;
  section: SectionState;
  voiceSample: string;
  running: boolean;
  /** The name shown on posts, as the platform would show it. */
  displayName: string;
  /** Brand kit: the handle and headline previews show, and the words posts should not contain. */
  handle: string;
  headline: string;
  avoid: string[];
  /** The moment in the source the user has opened, if any. */
  activeSec: number | null;
  onEdit: (update: (c: Campaign) => Campaign) => void;
  onRegenerate: () => void;
  onCopied: (label: string) => void;
  /** A short message for the toast, such as where a share link went. */
  onNotice: (message: string) => void;
  onJump: (sec: number) => void;
}

const VERDICT_STYLE: Record<Verification, string> = {
  Verified: "bg-ok-soft text-ok",
  Paraphrased: "bg-warn-soft text-warn",
  "Not found": "bg-live/15 text-live",
};

function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="card relative space-y-2.5 overflow-hidden p-4" aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="h-3.5 rounded-full bg-sage" style={{ width: `${92 - i * 14}%` }} />
      ))}
      <div className="shimmer absolute inset-0" />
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
  id: FormatId;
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
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div>
          <h2 id={`panel-${id}-title`} className="heading text-2xl">
            {title}
          </h2>
          <p className="mt-1 text-sm text-muted">{note}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {section.status === "waiting" && <span className="text-sm text-muted">Waiting for the model…</span>}
          {section.status === "writing" && (
            <span className="flex items-center gap-1.5 text-sm text-muted" role="status">
              <span className="pulse-live size-2 rounded-full bg-accent" aria-hidden="true" /> Writing
            </span>
          )}
          {actions}
          {/* While a section is still waiting its first words there is nothing to retry yet. */}
          {section.status !== "waiting" && (
            <Button variant="quiet" size="sm" disabled={running} onClick={onRegenerate}>
              <RotateCw /> {hasContent ? "Regenerate" : "Try again"}
            </Button>
          )}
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

function TimeChip({ sec, active, onJump }: { sec: number; active: boolean; onJump: (sec: number) => void }) {
  return (
    <button
      type="button"
      onClick={() => onJump(sec)}
      aria-expanded={active}
      className={cn(
        "rounded-full px-2 py-0.5 font-mono text-xs tabular text-accent hover:brightness-125",
        active ? "bg-accent text-on-accent hover:brightness-100" : "bg-accent-soft"
      )}
      title="Show the moment this came from"
    >
      Said at {formatTimecode(sec)}
    </button>
  );
}

/** The sentence that was spoken at the second a post cites, with a link to hear it. */
function SaidExcerpt({ campaign, sec }: { campaign: Campaign; sec: number }) {
  const segment = campaign.transcript ? nearestSegment(sec, campaign.transcript) : null;
  if (!segment) return null;
  const isVideo = /^[A-Za-z0-9_-]{11}$/.test(campaign.videoId);
  // In someone else's video the words are theirs, not the person posting's.
  const who = campaign.perspective === "other" ? campaign.speaker?.trim() || "The speaker" : "You";
  return (
    <div className="settle mt-3 rounded-[var(--radius-control)] border bg-paper p-3">
      <p className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <span>
          {who} said, at <span className="font-mono tabular text-ink">{formatTimecode(segment.sec)}</span>
        </span>
        {isVideo && (
          <a
            href={`https://www.youtube.com/watch?v=${campaign.videoId}&t=${segment.sec}s`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 text-accent underline-offset-4 hover:underline"
          >
            Open on YouTube <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
        )}
      </p>
      <p className="reading mt-1 text-[0.95rem]">&ldquo;{segment.text}&rdquo;</p>
    </div>
  );
}

/** A small field for the name shown on previews. Asked for here, where the name appears. */
export function NameField() {
  const prefs = useSyncExternalStore(prefsStore.subscribe, prefsStore.getSnapshot, prefsStore.getServerSnapshot);
  const value = prefs.displayName === DEFAULT_PREFS.displayName ? "" : prefs.displayName;
  return (
    <label className="flex items-center gap-2 text-sm text-muted">
      <span className="whitespace-nowrap">Shown as</span>
      <input
        value={value}
        maxLength={40}
        placeholder="Your name"
        onChange={(e) => updatePrefs({ displayName: e.target.value })}
        className="h-8 w-32 rounded-[var(--radius-control)] border bg-paper px-2.5 text-sm text-ink placeholder:text-muted focus:border-accent"
      />
    </label>
  );
}

const nameOf = (displayName: string) => displayName.trim() || "Your Name";

// --- X thread -------------------------------------------------------------------------

export function ThreadPanel(props: PanelProps & { numbered: boolean; onNumbered: (v: boolean) => void }) {
  const { campaign, section, voiceSample, numbered, onNumbered, displayName, handle, avoid, activeSec, onEdit, onCopied, onNotice, onJump } = props;
  const writing = section.status === "writing";
  const total = campaign.thread.length;
  const name = nameOf(displayName);

  const openInX = async () => {
    const first = firstThreadPost(threadForCopy(campaign, numbered));
    if (shareToX(first)) onNotice("X is open with the first post. Reply to it with the rest");
    else onNotice((await copyToClipboard(first)) ? "Too long for a link, so it is copied. Paste it into X" : "Too long for a link");
  };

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
      note="Each post is counted the way X counts it."
      props={props}
      hasContent={total > 0}
      actions={
        total > 0 && !writing ? (
          <>
            <NameField />
            <label className="mx-1 flex items-center gap-1.5 whitespace-nowrap text-sm text-muted">
              <input type="checkbox" checked={numbered} onChange={(e) => onNumbered(e.target.checked)} className="size-4 accent-[var(--accent)]" />
              Number posts
            </label>
            <Button variant="outline" size="sm" onClick={copyAll}>
              <Copy /> Copy thread
            </Button>
            <Button variant="outline" size="sm" onClick={() => void openInX()} title="Opens X with the first post filled in">
              <ExternalLink /> Open in X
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
          const sec = post.sourceSec;
          const open = typeof sec === "number" && activeSec === sec;
          return (
            <EditableBlock
              key={i}
              label={`Post ${i + 1}`}
              kind="x"
              value={post.text}
              voiceSample={voiceSample}
              writing={writing && isLast}
              avatarName={name}
              onCopied={onCopied}
              onChange={(text) => onEdit((c) => ({ ...c, thread: c.thread.map((p, j) => (j === i ? { ...p, text } : p)) }))}
              header={
                <>
                  <span className="font-semibold">{name}</span>
                  <span className="text-muted">@{handle || handleFor(name)}</span>
                  <span className="font-mono text-xs tabular text-muted">
                    {i + 1}/{total}
                  </span>
                  {typeof sec === "number" && <TimeChip sec={sec} active={open} onJump={onJump} />}
                </>
              }
              meter={
                <span className={cn("font-mono text-xs tabular", count > X_LIMIT ? "font-medium text-live" : "text-muted")}>
                  {count}/{X_LIMIT}
                </span>
              }
              avoid={avoid}
              flagSection="thread"
              flagIndex={i}
              below={open && typeof sec === "number" ? <SaidExcerpt campaign={campaign} sec={sec} /> : null}
            />
          );
        })}
      </div>
    </PanelShell>
  );
}

// --- LinkedIn --------------------------------------------------------------------------

export function LinkedInPanel(props: PanelProps) {
  const { campaign, section, voiceSample, displayName, headline, avoid, onEdit, onCopied, onNotice } = props;
  const text = campaign.linkedin;
  const opening = text.split("\n").slice(0, 2).join(" ").length;
  const writing = section.status === "writing";
  const name = nameOf(displayName);

  return (
    <PanelShell
      id="linkedin"
      title="LinkedIn post"
      note={`LinkedIn cuts the feed preview at about ${LINKEDIN_FOLD} characters.`}
      props={props}
      hasContent={text.length > 0}
      actions={
        text.length > 0 && !writing ? (
          <>
            <NameField />
            <Button
              variant="outline"
              size="sm"
              title="Copies the post and opens LinkedIn's composer"
              onClick={async () => {
                const result = await shareToLinkedIn(text);
                onNotice(result.copied ? "Copied. LinkedIn is open: paste if the box is empty" : "LinkedIn is open. Copy the post first");
              }}
            >
              <ExternalLink /> Open in LinkedIn
            </Button>
          </>
        ) : null
      }
    >
      {(text || writing) && (
        <EditableBlock
          label="LinkedIn post"
          kind="linkedin"
          value={text}
          voiceSample={voiceSample}
          writing={writing}
          minRows={10}
          avatarName={name}
          avoid={avoid}
          flagSection="linkedin"
          textClassName="reading text-[1.02rem]"
          onCopied={onCopied}
          onChange={(linkedin) => onEdit((c) => ({ ...c, linkedin }))}
          header={
            <>
              <span className="font-semibold">{name}</span>
              <span className="text-muted">{headline || "Your headline"}</span>
            </>
          }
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
  const { campaign, section, onCopied, onNotice, onJump } = props;
  const clips = campaign.clips;
  const writing = section.status === "writing";

  const saveCard = async (clip: ClipMoment) => {
    try {
      const blob = await renderQuoteCard({
        quote: clip.quote,
        headline: clip.headline,
        author: campaign.videoAuthor,
        videoTitle: campaign.videoTitle,
        startSec: clip.startSec,
        timeline: campaign.timeline,
      });
      downloadBlob(`scriptmatrix-quote-${slugify(clip.headline)}.png`, blob);
      onNotice("Quote card saved");
    } catch (err) {
      onNotice(err instanceof Error ? err.message : "Couldn't make the card");
    }
  };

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
          <li key={i} className="card p-4">
            <div className="flex flex-wrap items-center gap-2">
              {campaign.hasTiming !== false && (
                <TimeChip sec={clip.startSec} active={props.activeSec === clip.startSec} onJump={onJump} />
              )}
              <h3 className="font-semibold">{clip.headline}</h3>
              <span className="ml-auto flex items-center gap-1">
                {!writing && (
                  <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", VERDICT_STYLE[clip.verification])}>
                    {clip.verification}
                  </span>
                )}
                {!writing && clip.verification !== "Not found" && (
                  <Button variant="quiet" size="sm" aria-label={`Save quote ${i + 1} as an image`} onClick={() => void saveCard(clip)}>
                    <ImageDown /> <span className="max-sm:sr-only">Image</span>
                  </Button>
                )}
                <CopyButton text={clip.quote} label={`Quote ${i + 1}`} onCopied={onCopied} />
              </span>
            </div>
            <blockquote className="reading mt-2.5 text-[1.05rem]">&ldquo;{clip.quote}&rdquo;</blockquote>
            {!writing && clip.verification === "Not found" && (
              <p className="mt-2 text-sm text-live">These words are not in the transcript. Do not post this as a quote.</p>
            )}
            {props.activeSec === clip.startSec && <SaidExcerpt campaign={campaign} sec={clip.startSec} />}
          </li>
        ))}
      </ul>
    </PanelShell>
  );
}

// --- Hooks -------------------------------------------------------------------------------

export function HooksPanel(props: PanelProps) {
  const { campaign, section, voiceSample, avoid, onEdit, onCopied } = props;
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
          <div className="rounded-[var(--radius-surface)] border border-accent/30 bg-accent-soft p-4">
            <h3 className="text-sm font-semibold text-accent">Core thesis</h3>
            <p className={cn("reading mt-1 text-[1.05rem]", writing && campaign.hooks.length === 0 && "writing")}>{campaign.thesis}</p>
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
            avoid={avoid}
            flagSection="hooks"
            flagIndex={i}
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
  const { campaign, section, voiceSample, avoid, onEdit, onCopied } = props;
  const writing = section.status === "writing";
  const first = campaign.newsletter.split("\n")[0] ?? "";
  const subject = first.startsWith("Subject:") ? first.replace(/^Subject:\s*/, "") : "";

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
          avoid={avoid}
          flagSection="newsletter"
          textClassName="reading text-[1.02rem]"
          onCopied={onCopied}
          onChange={(newsletter) => onEdit((c) => ({ ...c, newsletter }))}
          header={
            <>
              <span className="font-semibold">Dispatch</span>
              {subject && <span className="text-muted">Subject: {subject}</span>}
            </>
          }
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
