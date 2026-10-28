"use client";

import { AlertCircle, FileText, Loader2, Square } from "lucide-react";
import Link from "next/link";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import type { Prefetch } from "@/hooks/usePrefetch";
import { formatTimecode } from "@/lib/format";

interface SourcePanelProps {
  url: string;
  onUrl: (value: string) => void;
  pasted: string;
  onPasted: (value: string) => void;
  showPaste: boolean;
  onShowPaste: (value: boolean) => void;
  prefetch: Prefetch;
  running: boolean;
  /** Plain-language name of what the run is doing right now. */
  stage: string;
  onSubmit: () => void;
  onCancel: () => void;
  error: string | null;
  errorAction?: "login" | "upgrade" | "sample" | null;
  /** Offered beside a daily-limit message, so the person has something to look at meanwhile. */
  onSample?: () => void;
  /** Style choices shown inside the card, under the input. */
  footer?: React.ReactNode;
}

/** The one input that starts everything: a link or a transcript, and the button that writes. */
export function SourcePanel({
  url,
  onUrl,
  pasted,
  onPasted,
  showPaste,
  onShowPaste,
  prefetch,
  running,
  stage,
  onSubmit,
  onCancel,
  error,
  errorAction,
  onSample,
  footer,
}: SourcePanelProps) {
  const urlId = useId();
  const pasteId = useId();
  const canSubmit = Boolean(url.trim() || (showPaste && pasted.trim()));

  const submitOnShortcut = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && canSubmit && !running) {
      e.preventDefault();
      onSubmit();
    }
  };

  return (
    <form
      className="card p-2.5 sm:p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit && !running) onSubmit();
      }}
    >
      <div className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor={urlId} className="sr-only">
          YouTube link
        </label>
        <input
          id={urlId}
          type="text"
          inputMode="url"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          value={url}
          onChange={(e) => onUrl(e.target.value)}
          onKeyDown={submitOnShortcut}
          placeholder="Paste a YouTube link"
          className="h-14 w-full min-w-0 rounded-[calc(var(--radius-surface)-4px)] border bg-paper px-4 text-base outline-none sm:w-auto sm:flex-1 placeholder:text-muted focus:border-accent focus:shadow-[0_0_0_4px_color-mix(in_oklab,var(--accent)_22%,transparent)]"
        />
        {running ? (
          <Button type="button" variant="outline" size="lg" className="h-14 sm:min-w-40" onClick={onCancel}>
            <Square className="size-3.5 fill-current" /> Stop
          </Button>
        ) : (
          <Button type="submit" variant="primary" size="lg" className="h-14 sm:min-w-40" disabled={!canSubmit}>
            Write my posts
          </Button>
        )}
      </div>

      <div className="px-1.5">
        <PrefetchLine prefetch={prefetch} />

        {showPaste ? (
          <div className="mt-3">
            <label htmlFor={pasteId} className="mb-1.5 block text-sm font-medium">
              Transcript
            </label>
            <textarea
              id={pasteId}
              value={pasted}
              onChange={(e) => onPasted(e.target.value)}
              onKeyDown={submitOnShortcut}
              rows={7}
              placeholder="Paste the transcript. Lines that start with [02:15] keep their timestamps."
              className="w-full rounded-[calc(var(--radius-surface)-4px)] border bg-paper p-3.5 text-sm leading-relaxed outline-none placeholder:text-muted focus:border-accent focus:shadow-[0_0_0_4px_color-mix(in_oklab,var(--accent)_22%,transparent)]"
            />
            <button type="button" onClick={() => onShowPaste(false)} className="mt-1.5 text-sm text-muted underline underline-offset-4 hover:text-ink">
              Hide the transcript box
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onShowPaste(true)}
            className="mt-3 flex items-center gap-1.5 text-sm font-medium text-accent underline-offset-4 hover:underline"
          >
            <FileText className="size-4" aria-hidden="true" /> Paste a transcript instead
          </button>
        )}

        {error && (
          <p role="alert" className="mt-3 flex items-start gap-2.5 rounded-[var(--radius-control)] border border-live/40 bg-live/10 p-3 text-sm">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-live" aria-hidden="true" />
            <span>
              {error}{" "}
              {errorAction === "login" && (
                <Link href="/login?next=/studio" className="font-medium text-accent underline underline-offset-4">
                  Sign in
                </Link>
              )}
              {errorAction === "sample" && onSample && (
                <button type="button" onClick={onSample} className="font-medium text-accent underline underline-offset-4">
                  Look at the sample output
                </button>
              )}
              {errorAction === "upgrade" && (
                <Link href="/#pricing" className="font-medium text-accent underline underline-offset-4">
                  See plans
                </Link>
              )}
            </span>
          </p>
        )}

        {running && (
          <p className="mt-3 flex items-center gap-2 text-sm text-muted" role="status">
            <span className="pulse-live size-2 rounded-full bg-accent" aria-hidden="true" />
            {stage || "Starting"}…
          </p>
        )}

        {footer && <div className="mt-3 border-t pb-1 pt-3">{footer}</div>}
        {!footer && (
          <p className="pb-1 pt-2 text-xs text-muted">{canSubmit ? "Ctrl or Cmd + Enter also starts it." : ""}</p>
        )}
      </div>
    </form>
  );
}

function PrefetchLine({ prefetch }: { prefetch: Prefetch }) {
  if (prefetch.status === "idle") return null;
  return (
    <p className="mt-2.5 flex items-center gap-1.5 text-sm text-muted" aria-live="polite">
      {prefetch.status === "loading" && (
        <>
          <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> Checking the video…
        </>
      )}
      {prefetch.status === "ready" && (
        <span className="min-w-0 truncate">
          <span className="text-ok">Ready</span> · {prefetch.title}
          {prefetch.durationSec ? ` · about ${formatTimecode(prefetch.durationSec)}` : ""}
        </span>
      )}
      {prefetch.status === "unavailable" && (
        <span>Can&apos;t preview this video yet. You can still try it, or paste the transcript.</span>
      )}
    </p>
  );
}
