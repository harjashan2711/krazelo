"use client";

import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SectionState } from "@/hooks/useGeneration";
import { copyToClipboard } from "@/lib/download";
import {
  CAPTION_LABELS,
  CAPTION_LIMITS,
  CAPTION_PLATFORMS,
  EXTRA_INFO,
  joinCaptions,
  markdownWords,
  parseCaptions,
  type CaptionPlatform,
} from "@/lib/formats";
import type { Campaign, ExtraId } from "@/lib/types";
import { cn } from "@/lib/utils";
import { PanelShell } from "./Channels";
import { EditableBlock } from "./EditableBlock";

export interface ExtraPanelProps {
  campaign: Campaign;
  state: SectionState;
  voiceSample: string;
  running: boolean;
  avoid: string[];
  onEdit: (update: (c: Campaign) => Campaign) => void;
  onRegenerate: () => void;
  onCopied: (label: string) => void;
}

const setExtra = (id: ExtraId, text: string) => (c: Campaign): Campaign => ({ ...c, extras: { ...c.extras, [id]: text } });

const shell = (id: ExtraId, props: ExtraPanelProps, hasContent: boolean, children: React.ReactNode, actions?: React.ReactNode) => (
  <PanelShell
    id={id}
    title={EXTRA_INFO[id].label}
    note={EXTRA_INFO[id].blurb}
    props={{ section: props.state, running: props.running, onRegenerate: props.onRegenerate }}
    hasContent={hasContent}
    actions={actions}
  >
    {children}
  </PanelShell>
);

const CopyAll = ({ text, label, onCopied }: { text: string; label: string; onCopied: (label: string) => void }) => (
  <Button
    variant="outline"
    size="sm"
    onClick={async () => {
      if (await copyToClipboard(text)) onCopied(label);
    }}
  >
    <Copy /> Copy
  </Button>
);

// --- Blog article -----------------------------------------------------------------------------

export function ArticlePanel(props: ExtraPanelProps) {
  const { campaign, state, voiceSample, avoid, onEdit, onCopied } = props;
  const text = campaign.extras?.article ?? "";
  const writing = state.status === "writing";
  const words = markdownWords(text);

  return shell(
    "article",
    props,
    text.length > 0,
    (text || writing) && (
      <EditableBlock
        label="Blog article"
        kind="linkedin"
        value={text}
        voiceSample={voiceSample}
        writing={writing}
        minRows={18}
        avoid={avoid}
        flagSection="article"
        textClassName="reading text-[1.05rem]"
        onCopied={onCopied}
        onChange={(v) => onEdit(setExtra("article", v))}
        header={<span className="font-semibold">Markdown</span>}
        meter={
          <span className={cn("font-mono text-xs tabular", words > 1100 || (words < 600 && !writing) ? "text-warn" : "text-muted")}>
            {words} words
          </span>
        }
      />
    ),
    text && !writing ? <CopyAll text={text} label="Article" onCopied={onCopied} /> : null
  );
}

// --- YouTube description and chapters -----------------------------------------------------------

const CHAPTER_LINE = /^(\d{1,2}:)?\d{1,2}:\d{2}\s+\S/;

export function YoutubePanel(props: ExtraPanelProps) {
  const { campaign, state, voiceSample, avoid, onEdit, onCopied } = props;
  const text = campaign.extras?.youtube ?? "";
  const writing = state.status === "writing";
  const chapters = text.split("\n").filter((l) => CHAPTER_LINE.test(l.trim()));
  // YouTube only turns a list into chapters when it starts at 0:00 and has at least three.
  const valid = chapters.length >= 3 && /^0{1,2}:00\s/.test(chapters[0].trim());

  return shell(
    "youtube",
    props,
    text.length > 0,
    (text || writing) && (
      <EditableBlock
        label="YouTube description"
        kind="linkedin"
        flagSection="youtube"
        value={text}
        voiceSample={voiceSample}
        writing={writing}
        minRows={12}
        avoid={avoid}
        onCopied={onCopied}
        onChange={(v) => onEdit(setExtra("youtube", v))}
        header={<span className="font-semibold">Paste into the description box</span>}
        meter={
          <span className={cn("font-mono text-xs tabular", chapters.length > 0 && !valid && !writing ? "text-warn" : "text-muted")}>
            {chapters.length === 0
              ? "No chapters: this source has no timestamps"
              : valid
                ? `${chapters.length} chapters`
                : `${chapters.length} chapters. YouTube needs 3 or more, starting at 0:00`}
          </span>
        }
      />
    ),
    text && !writing ? <CopyAll text={text} label="Description" onCopied={onCopied} /> : null
  );
}

// --- Short captions -------------------------------------------------------------------------------

export function CaptionsPanel(props: ExtraPanelProps) {
  const { campaign, state, voiceSample, avoid, onEdit, onCopied } = props;
  const text = campaign.extras?.captions ?? "";
  const writing = state.status === "writing";
  const parts = parseCaptions(text);
  // Captions stream in order, so the caret belongs to the last one that has started.
  const typing = [...CAPTION_PLATFORMS].reverse().find((p) => parts[p].length > 0);

  const change = (platform: CaptionPlatform, value: string) =>
    onEdit(setExtra("captions", joinCaptions({ ...parts, [platform]: value })));

  return shell(
    "captions",
    props,
    text.length > 0,
    (text || writing) && (
      <div className="space-y-3">
        {CAPTION_PLATFORMS.map((platform) => {
          const value = parts[platform];
          const limit = CAPTION_LIMITS[platform];
          return (
            <EditableBlock
              key={platform}
              label={`${CAPTION_LABELS[platform]} caption`}
              flagSection="captions"
              kind={platform === "instagram" ? "linkedin" : "x"}
              value={value}
              voiceSample={voiceSample}
              writing={writing && platform === typing}
              minRows={platform === "instagram" ? 6 : 3}
              avoid={avoid}
              onCopied={onCopied}
              onChange={(v) => change(platform, v)}
              header={<span className="font-semibold">{CAPTION_LABELS[platform]}</span>}
              meter={
                <span className={cn("font-mono text-xs tabular", value.length > limit ? "font-medium text-live" : "text-muted")}>
                  {value.length}/{limit}
                </span>
              }
            />
          );
        })}
      </div>
    )
  );
}
