"use client";

import { useState } from "react";
import { countXCharacters, formatTimecode, LINKEDIN_FOLD, X_LIMIT } from "@/lib/format";
import { cn } from "@/lib/utils";

/** An @handle made from a display name: lowercase letters and digits only. */
export const handleFor = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 15) || "yourhandle";

export function Avatar({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <span
      aria-hidden="true"
      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sage text-xs font-semibold text-ink"
    >
      {initials || "SM"}
    </span>
  );
}

interface XPostProps {
  text: string;
  index: number;
  total: number;
  name: string;
  handle: string;
  sourceSec?: number;
  onSourceClick?: (sec: number) => void;
  numbered?: boolean;
  className?: string;
}

/** A single post of an X thread, with the character count X would show. */
export function XPostPreview({
  text,
  index,
  total,
  name,
  handle,
  sourceSec,
  onSourceClick,
  numbered = true,
  className,
}: XPostProps) {
  const shown = numbered && total > 1 ? `${index + 1}/${total} ${text}` : text;
  const count = countXCharacters(shown);
  const over = count > X_LIMIT;

  return (
    <article
      className={cn("card flex gap-3 p-4", className)}
      aria-label={`Post ${index + 1} of ${total}`}
    >
      <Avatar name={name} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm">
          <span className="font-semibold">{name}</span>{" "}
          <span className="text-muted">@{handle}</span>
        </p>
        <p className="mt-1 whitespace-pre-wrap break-words text-[0.9375rem] leading-relaxed">{shown}</p>
        <div className="mt-3 flex items-center justify-between gap-3 font-mono text-xs tabular text-muted">
          {typeof sourceSec === "number" ? (
            <button
              type="button"
              onClick={() => onSourceClick?.(sourceSec)}
              className="relative bg-accent-soft px-2 py-0.5 text-accent after:absolute after:inset-x-0 after:-inset-y-3 after:content-[''] hover:underline"
              title="Jump to this moment in the source"
            >
              Said at {formatTimecode(sourceSec)}
            </button>
          ) : (
            <span />
          )}
          <span className={cn(over && "font-medium text-live")} aria-label={`${count} of ${X_LIMIT} characters`}>
            {count}/{X_LIMIT}
          </span>
        </div>
      </div>
    </article>
  );
}

/** Cut the text at the LinkedIn mobile fold without splitting a word. */
export function splitAtFold(text: string): { visible: string; hidden: string } {
  if (text.length <= LINKEDIN_FOLD) return { visible: text, hidden: "" };
  const cut = text.lastIndexOf(" ", LINKEDIN_FOLD);
  const at = cut > LINKEDIN_FOLD * 0.6 ? cut : LINKEDIN_FOLD;
  return { visible: text.slice(0, at), hidden: text.slice(at) };
}

interface LinkedInProps {
  text: string;
  name: string;
  headline: string;
  className?: string;
}

export function LinkedInPreview({ text, name, headline, className }: LinkedInProps) {
  const [expanded, setExpanded] = useState(false);
  const { visible, hidden } = splitAtFold(text);

  return (
    <article
      className={cn("card p-4", className)}
      aria-label="LinkedIn post preview"
    >
      <div className="flex items-center gap-3">
        <Avatar name={name} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{name}</p>
          <p className="truncate text-xs text-muted">{headline}</p>
        </div>
      </div>
      <p className="mt-3 whitespace-pre-wrap break-words text-[0.9375rem] leading-relaxed">
        {expanded || !hidden ? text : visible}
        {!expanded && hidden && (
          <>
            {"… "}
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="relative font-medium text-muted after:absolute after:-inset-x-1 after:-inset-y-3 after:content-[''] hover:text-ink hover:underline"
            >
              see more
            </button>
          </>
        )}
      </p>
      {hidden && (
        <p className="mt-3 border-t pt-2 font-mono text-xs tabular text-muted">
          {visible.length} characters show before “see more”
        </p>
      )}
    </article>
  );
}

export function NewsletterPreview({ text, className }: { text: string; className?: string }) {
  const lines = text.split("\n");
  const subjectLine = lines[0]?.startsWith("Subject:") ? lines[0].replace(/^Subject:\s*/, "") : "";
  const body = (subjectLine ? lines.slice(1) : lines).join("\n").trim();

  return (
    <article
      className={cn("card overflow-hidden", className)}
      aria-label="Newsletter preview"
    >
      <div className="border-b bg-sage/50 px-4 py-2.5 text-xs text-muted">
        <span>Subject</span>
        <p className="mt-0.5 text-sm font-semibold text-ink">{subjectLine || "No subject yet"}</p>
      </div>
      <div className="reading px-5 py-4 text-[0.95rem] whitespace-pre-wrap">{body}</div>
    </article>
  );
}
