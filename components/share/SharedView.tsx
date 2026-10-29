"use client";

import { Check, Copy, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { handleFor, LinkedInPreview, NewsletterPreview, XPostPreview } from "@/components/previews/PostPreviews";
import { buttonVariants, Button } from "@/components/ui/button";
import { copyToClipboard } from "@/lib/download";
import { decodeShare, type SharedWork } from "@/lib/share-link";
import { formatTimecode } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PRODUCT_NAME } from "@/lib/site";

type State = { status: "loading" } | { status: "invalid" } | { status: "ready"; work: SharedWork };

const VERDICT_STYLE = {
  Verified: "bg-ok-soft text-ok",
  Paraphrased: "bg-warn-soft text-warn",
  "Not found": "bg-live/15 text-live",
} as const;

function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      variant="quiet"
      size="sm"
      aria-label={`Copy ${label}`}
      onClick={async () => {
        if (await copyToClipboard(text)) {
          setDone(true);
          setTimeout(() => setDone(false), 1600);
        }
      }}
    >
      {done ? <Check className="text-ok" /> : <Copy />} {done ? "Copied" : "Copy"}
    </Button>
  );
}

function Section({ title, note, copy, children }: { title: string; note?: string; copy?: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="space-y-3">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="heading text-2xl">{title}</h2>
          {note && <p className="mt-1 text-sm text-muted">{note}</p>}
        </div>
        {copy && <CopyButton text={copy} label={title} />}
      </header>
      {children}
    </section>
  );
}

/** A read-only view of posts someone shared. Everything it shows came from the link itself. */
export function SharedView() {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    const read = () =>
      decodeShare(window.location.hash).then((work) => {
        if (!cancelled) setState(work ? { status: "ready", work } : { status: "invalid" });
      });
    void read();
    window.addEventListener("hashchange", read);
    return () => {
      cancelled = true;
      window.removeEventListener("hashchange", read);
    };
  }, []);

  if (state.status === "loading") {
    return <p className="py-24 text-center text-muted" aria-busy="true">Opening the posts…</p>;
  }

  if (state.status === "invalid") {
    return (
      <div className="mx-auto max-w-[560px] py-24 text-center">
        <h1 className="heading text-3xl">This link doesn&apos;t open</h1>
        <p className="mt-3 text-muted">
          It may have been cut short when it was pasted, or it was made by a different version of {PRODUCT_NAME}. Ask the
          person who sent it for a new one.
        </p>
        <Link href="/studio" className={cn(buttonVariants({ variant: "primary", size: "lg" }), "mt-8")}>
          Make your own
        </Link>
      </div>
    );
  }

  const { work } = state;
  const name = work.name.trim() || work.author || PRODUCT_NAME;
  const handle = handleFor(name);
  const total = work.thread.length;
  const thread = work.thread.map((p, i) => `${i + 1}/${total} ${p.text}`).join("\n\n");
  const isVideo = /^[A-Za-z0-9_-]{11}$/.test(work.videoId);

  return (
    <article className="mx-auto w-full max-w-[860px] space-y-12 px-4 py-12 sm:px-6 sm:py-16">
      <header>
        <p className="text-sm font-medium text-accent">Shared with you</p>
        <h1 className="mt-3 text-[clamp(2rem,5vw,3.5rem)] font-semibold leading-[1.02] tracking-[-0.03em]">{work.title || "A set of posts"}</h1>
        <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-muted">
          <span>{work.author}</span>
          {isVideo && (
            <a
              href={`https://www.youtube.com/watch?v=${work.videoId}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 text-accent underline-offset-4 hover:underline"
            >
              Watch the source <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
          )}
        </p>
        {work.thesis && <p className="reading mt-6 text-[1.15rem]">{work.thesis}</p>}
      </header>

      {total > 0 && (
        <Section title="X thread" note="Each post is counted the way X counts it." copy={thread}>
          <div className="space-y-3">
            {work.thread.map((p, i) => (
              <XPostPreview key={i} text={p.text} index={i} total={total} name={name} handle={handle} sourceSec={p.sourceSec} />
            ))}
          </div>
        </Section>
      )}

      {work.linkedin && (
        <Section title="LinkedIn post" copy={work.linkedin}>
          <LinkedInPreview text={work.linkedin} name={name} headline="" />
        </Section>
      )}

      {work.newsletter && (
        <Section title="Newsletter" copy={work.newsletter}>
          <NewsletterPreview text={work.newsletter} />
        </Section>
      )}

      {work.hooks.length > 0 && (
        <Section title="Opening hooks">
          <ul className="space-y-3">
            {work.hooks.map((h, i) => (
              <li key={i} className="card flex items-start justify-between gap-3 p-4">
                <div>
                  <p className="text-sm font-semibold text-muted">{h.angle}</p>
                  <p className="mt-1">{h.hook}</p>
                </div>
                <CopyButton text={h.hook} label={`${h.angle} hook`} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {work.clips.length > 0 && (
        <Section title="Clip moments" note="Each quote was checked against the real transcript.">
          <ul className="space-y-3">
            {work.clips.map((c, i) => (
              <li key={i} className="card p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-accent-soft px-2 py-0.5 font-mono text-xs tabular text-accent">
                    {formatTimecode(c.startSec)}
                  </span>
                  <h3 className="font-semibold">{c.headline}</h3>
                  <span className={cn("ml-auto rounded-full px-2.5 py-0.5 text-xs font-semibold", VERDICT_STYLE[c.verification])}>
                    {c.verification}
                  </span>
                </div>
                <blockquote className="reading mt-2.5 text-[1.05rem]">&ldquo;{c.quote}&rdquo;</blockquote>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <aside className="card relative isolate overflow-hidden p-8 text-center sm:p-12">
        <div className="aurora" aria-hidden="true" />
        <div className="relative z-10">
          <h2 className="display text-fade mx-auto max-w-[16ch] text-[clamp(1.75rem,4vw,2.75rem)]">Turn your own video into a week of posts.</h2>
          <Link href="/studio" className={cn(buttonVariants({ variant: "primary", size: "lg" }), "mt-6 rounded-full px-8")}>
            Try {PRODUCT_NAME}
          </Link>
          <p className="mt-3 text-sm text-muted">Free to start. No card.</p>
        </div>
      </aside>
    </article>
  );
}
