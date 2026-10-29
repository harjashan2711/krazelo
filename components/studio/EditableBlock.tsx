"use client";

import { Check, Copy, Redo2, Undo2, Wand2 } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Avatar } from "@/components/previews/PostPreviews";
import { Button } from "@/components/ui/button";
import { findAvoided } from "@/lib/brand";
import { REASON_LABEL } from "@/lib/flags";
import type { FormatId, TextFlag } from "@/lib/types";
import { findBannedPhrases } from "@/lib/verification";
import { useFlags } from "./FlagsContext";
import { cn } from "@/lib/utils";

const REFINE_CHIPS = ["Shorter", "Punchier", "More contrarian", "More concrete"] as const;
const DE_AI = "Remove any stock AI phrasing and say the specific thing instead, keeping every fact";

export function AutoTextarea({
  value,
  onChange,
  className,
  minRows = 2,
  readOnly,
  label,
  onKeyDown,
}: {
  value: string;
  onChange: (value: string) => void;
  className?: string;
  minRows?: number;
  readOnly?: boolean;
  label: string;
  onKeyDown?: React.KeyboardEventHandler<HTMLTextAreaElement>;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  const fit = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(el.scrollHeight, minRows * 24)}px`;
  }, [minRows]);

  // Grow with the text. Layout effect so the height settles before paint.
  useLayoutEffect(fit, [value, fit]);

  // The same text needs more lines when the box gets narrower (a resized window, a rotated phone, a
  // panel shown after being hidden) and different lines once the web font arrives.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let width = el.offsetWidth;
    const observer = new ResizeObserver(() => {
      if (el.offsetWidth === width) return;
      width = el.offsetWidth;
      fit();
    });
    observer.observe(el);
    void document.fonts?.ready.then(fit);
    return () => observer.disconnect();
  }, [fit]);

  return (
    <textarea
      ref={ref}
      aria-label={label}
      value={value}
      rows={minRows}
      readOnly={readOnly}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
      className={className}
    />
  );
}

interface EditableBlockProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Which prompt the rewrite uses: short-form X or long-form. */
  kind: "x" | "linkedin";
  voiceSample: string;
  /** Text is still arriving from the model. */
  writing?: boolean;
  header?: React.ReactNode;
  meter?: React.ReactNode;
  /** Shows a profile picture beside the post, the way the platform would. */
  avatarName?: string;
  /** Anything that belongs under the text, such as the line that was said. */
  below?: React.ReactNode;
  /** Words from the brand kit this text should not contain. */
  avoid?: string[];
  /** Which section this text belongs to, so flags raised on its sentences show here. */
  flagSection?: FormatId;
  /** Which post of the section, for sections made of several. */
  flagIndex?: number;
  textClassName?: string;
  minRows?: number;
  onCopied: (label: string) => void;
}

/** One post the user can edit in place, rewrite with AI, undo, and copy. */
export function EditableBlock({
  label,
  value,
  onChange,
  kind,
  voiceSample,
  writing = false,
  header,
  meter,
  avatarName,
  below,
  avoid,
  flagSection,
  flagIndex,
  textClassName,
  minRows = 2,
  onCopied,
}: EditableBlockProps) {
  const [refineOpen, setRefineOpen] = useState(false);
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  // Undo history covers AI rewrites; typing keeps the browser's own undo.
  const [history, setHistory] = useState<{ undo: string[]; redo: string[] }>({ undo: [], redo: [] });

  const { flags: allFlags, sourceId, onDismiss } = useFlags();
  const claims: TextFlag[] =
    writing || !flagSection
      ? []
      : allFlags.filter(
          (f) => f.section === flagSection && (f.index === undefined || f.index === flagIndex) && value.includes(f.sentence)
        );
  const flags = writing ? [] : findBannedPhrases(value);
  const avoided = writing ? [] : findAvoided(value, avoid ?? []);
  const hasHistory = history.undo.length > 0 || history.redo.length > 0;

  const rewrite = async (instruction: string, problems?: Array<{ sentence: string; detail: string }>) => {
    if (!instruction.trim() || !value.trim()) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/refine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, text: value, instruction, voiceSample, ...(problems && sourceId ? { ground: { sourceId, problems } } : {}) }),
      });
      const data = (await res.json()) as { text?: string; error?: string };
      if (!res.ok || !data.text) throw new Error(data.error || "Couldn't rewrite this. Try again.");
      setHistory((h) => ({ undo: [...h.undo.slice(-15), value], redo: [] }));
      onChange(data.text);
      setRefineOpen(false);
      setCustom("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't rewrite this. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const stepBack = () => {
    const target = history.undo[history.undo.length - 1];
    if (target === undefined) return;
    setHistory({ undo: history.undo.slice(0, -1), redo: [...history.redo, value] });
    onChange(target);
  };

  const stepForward = () => {
    const target = history.redo[history.redo.length - 1];
    if (target === undefined) return;
    setHistory({ undo: [...history.undo, value], redo: history.redo.slice(0, -1) });
    onChange(target);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      onCopied(label);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setError("Couldn't reach the clipboard. Select the text and copy it manually.");
    }
  };

  return (
    <div className="card group focus-within:border-[color-mix(in_oklab,var(--accent)_50%,var(--line))]">
      <div className="flex gap-3 p-4">
        {avatarName !== undefined && (
          <span className="max-sm:hidden">
            <Avatar name={avatarName} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          {/* On touch screens a wrapped row of controls sits far enough down that the thumb areas don't overlap. */}
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pointer-coarse:gap-y-5">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm">{header}</div>
            <div className="-mr-1.5 ml-auto flex items-center gap-0.5">
              {hasHistory && (
                <>
                  <Button variant="quiet" size="icon-sm" aria-label={`Undo rewrite of ${label}`} disabled={history.undo.length === 0 || busy} onClick={stepBack}>
                    <Undo2 />
                  </Button>
                  <Button variant="quiet" size="icon-sm" aria-label={`Redo rewrite of ${label}`} disabled={history.redo.length === 0 || busy} onClick={stepForward}>
                    <Redo2 />
                  </Button>
                </>
              )}
              {/* Refine appears on hover or focus where there is a pointer; touch screens always show it. */}
              <Button
                variant="quiet"
                size="sm"
                aria-expanded={refineOpen}
                disabled={writing || !value.trim()}
                onClick={() => setRefineOpen((v) => !v)}
                className={cn(
                  "[@media(hover:hover)]:opacity-0 group-focus-within:opacity-100 group-hover:opacity-100",
                  refineOpen && "opacity-100 text-ink"
                )}
              >
                <Wand2 /> <span className="max-sm:sr-only">Refine</span>
              </Button>
              <Button variant="quiet" size="sm" disabled={!value.trim()} onClick={copy}>
                {copied ? <Check className="check-in text-ok" /> : <Copy />} <span className="max-sm:sr-only">{copied ? "Copied" : "Copy"}</span>
              </Button>
            </div>
          </div>

          <AutoTextarea
            label={label}
            value={value}
            onChange={onChange}
            readOnly={writing}
            minRows={minRows}
            className={cn(
              "mt-1.5 block w-full resize-none rounded-[var(--radius-control)] bg-transparent text-[0.97rem] leading-relaxed outline-offset-4",
              writing && "writing",
              textClassName
            )}
          />
          {meter && <div className="mt-1 flex justify-end">{meter}</div>}
          {below}
        </div>
      </div>

      {(flags.length > 0 || avoided.length > 0) && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-b-[var(--radius-surface)] border-t bg-warn-soft px-4 py-2.5 text-sm text-warn">
          {flags.length > 0 && <span>Sounds machine-made: {flags.join(", ")}.</span>}
          {avoided.length > 0 && <span>Uses a word you avoid: {avoided.join(", ")}.</span>}
          <button
            type="button"
            disabled={busy}
            onClick={() => rewrite(avoided.length > 0 ? `${DE_AI}. Do not use these words or phrases: ${avoided.join(", ")}` : DE_AI)}
            className="font-medium underline underline-offset-4 hover:no-underline disabled:opacity-50"
          >
            {busy ? "Rewriting…" : "Rewrite it"}
          </button>
        </div>
      )}

      {claims.map((flag) => (
        <div
          key={`${flag.reason}:${flag.sentence}`}
          className={cn(
            "border-t px-4 py-2.5 text-sm",
            flag.severity === "high" ? "bg-warn-soft text-warn last:rounded-b-[var(--radius-surface)]" : "text-muted last:rounded-b-[var(--radius-surface)]"
          )}
        >
          <p>
            <span className="font-medium">{REASON_LABEL[flag.reason]}.</span> {flag.detail}{" "}
            <q className="reading text-ink/80">{flag.sentence}</q>
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1">
            <button
              type="button"
              disabled={busy || !sourceId}
              title={sourceId ? undefined : "The transcript is no longer saved. Start a new video to fix this."}
              onClick={() =>
                rewrite(
                  flag.kind === "consistency"
                    ? "Fix the count so it matches the transcript"
                    : flag.reason === "speaker-story"
                      ? "Rewrite the flagged sentence as commentary on what the speaker said"
                      : "Rewrite the flagged sentence using only what the transcript supports",
                  [{ sentence: flag.sentence, detail: flag.detail }]
                )
              }
              className="font-medium underline underline-offset-4 hover:no-underline disabled:opacity-50 disabled:no-underline"
            >
              {busy
                ? "Rewriting…"
                : flag.kind === "consistency"
                  ? "Fix it from the transcript"
                  : flag.reason === "speaker-story"
                    ? "Rewrite as commentary"
                    : "Rewrite from transcript"}
            </button>
            <button type="button" onClick={() => onDismiss(flag)} className="font-medium underline underline-offset-4 hover:no-underline">
              Keep it
            </button>
          </div>
        </div>
      ))}

      {refineOpen && (
        <div className="settle space-y-2.5 border-t px-4 py-3.5">
          <div className="flex flex-wrap gap-1.5">
            {REFINE_CHIPS.map((chip) => (
              <Button key={chip} variant="outline" size="sm" disabled={busy} onClick={() => rewrite(`Make it ${chip.toLowerCase()}`)}>
                {chip}
              </Button>
            ))}
          </div>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void rewrite(custom);
            }}
          >
            <input
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              maxLength={300}
              placeholder="Or say what to change, e.g. open with the number"
              aria-label={`Custom rewrite instruction for ${label}`}
              className="field h-9 min-w-0 flex-1 px-3 text-sm"
            />
            <Button type="submit" variant="primary" disabled={busy || !custom.trim()}>
              {busy ? "Rewriting…" : "Rewrite"}
            </Button>
          </form>
        </div>
      )}

      {error && (
        <p role="alert" className="border-t px-4 py-2 text-sm text-live">
          {error}
        </p>
      )}
    </div>
  );
}
