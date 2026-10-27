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
  onSubmit: () => void;
  onCancel: () => void;
  error: string | null;
  errorAction?: "login" | "upgrade" | null;
}

export function SourcePanel({
  url,
  onUrl,
  pasted,
  onPasted,
  showPaste,
  onShowPaste,
  prefetch,
  running,
  onSubmit,
  onCancel,
  error,
  errorAction,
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
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit && !running) onSubmit();
      }}
    >
      <div>
        <label htmlFor={urlId} className="mb-1.5 block text-sm font-semibold">
          YouTube link
        </label>
        <input
          id={urlId}
          type="url"
          inputMode="url"
          autoComplete="off"
          value={url}
          onChange={(e) => onUrl(e.target.value)}
          onKeyDown={submitOnShortcut}
          placeholder="https://www.youtube.com/watch?v=…"
          className="h-11 w-full rounded-[var(--radius-control)] border bg-surface px-3 text-[0.95rem] placeholder:text-muted focus:border-accent"
        />
        <PrefetchLine prefetch={prefetch} />
      </div>

      {showPaste ? (
        <div>
          <label htmlFor={pasteId} className="mb-1.5 block text-sm font-semibold">
            Transcript
          </label>
          <textarea
            id={pasteId}
            value={pasted}
            onChange={(e) => onPasted(e.target.value)}
            onKeyDown={submitOnShortcut}
            rows={7}
            placeholder="Paste the transcript. Lines that start with [02:15] keep their timestamps."
            className="w-full rounded-[var(--radius-control)] border bg-surface p-3 text-sm leading-relaxed placeholder:text-muted focus:border-accent"
          />
          <button type="button" onClick={() => onShowPaste(false)} className="mt-1 text-sm text-muted underline underline-offset-4 hover:text-ink">
            Hide the transcript box
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => onShowPaste(true)}
          className="flex items-center gap-1.5 text-sm font-medium text-accent underline-offset-4 hover:underline"
        >
          <FileText className="size-4" aria-hidden="true" /> Paste a transcript instead
        </button>
      )}

      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-[var(--radius-control)] border border-live/40 bg-live/10 p-3 text-sm">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-live" aria-hidden="true" />
          <span>
            {error}{" "}
            {errorAction === "login" && (
              <Link href="/login?next=/studio" className="font-medium text-accent underline underline-offset-4">
                Sign in
              </Link>
            )}
            {errorAction === "upgrade" && (
              <Link href="/#pricing" className="font-medium text-accent underline underline-offset-4">
                See plans
              </Link>
            )}
          </span>
        </p>
      )}

      {running ? (
        <Button type="button" variant="outline" size="lg" className="w-full" onClick={onCancel}>
          <Square className="size-3.5 fill-current" /> Stop
        </Button>
      ) : (
        <Button type="submit" variant="primary" size="lg" className="w-full" disabled={!canSubmit}>
          Write my posts
        </Button>
      )}
      <p className="text-center text-xs text-muted">
        {canSubmit ? "Ctrl or Cmd + Enter also starts it." : "Paste a link or a transcript to start."}
      </p>
    </form>
  );
}

function PrefetchLine({ prefetch }: { prefetch: Prefetch }) {
  if (prefetch.status === "idle") return null;
  return (
    <p className="mt-1.5 flex items-center gap-1.5 text-sm text-muted" aria-live="polite">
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
        <span>No captions found yet. Generating will transcribe the audio, which takes longer.</span>
      )}
    </p>
  );
}
