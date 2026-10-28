"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { normalizeYoutubeInput } from "@/lib/transcript";
import { ProofDemo } from "./ProofDemo";

const delay = (i: number) => ({ ["--i" as string]: i });

export function Hero() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const errorId = useId();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = url.trim();
    if (!value) {
      router.push("/studio");
      return;
    }
    const video = normalizeYoutubeInput(value);
    if (!video) {
      setError("That doesn't look like a YouTube link. Try one that contains watch?v= or youtu.be.");
      return;
    }
    router.push(`/studio?url=${encodeURIComponent(video.url)}&go=1`);
  };

  return (
    <section className="relative isolate overflow-hidden">
      <div className="aurora" aria-hidden="true" />
      <div className="grid-fade absolute inset-0 -z-10" aria-hidden="true" />

      <div className="relative z-10 mx-auto w-full max-w-[1180px] px-4 pb-20 pt-14 text-center sm:px-6 md:pt-20 lg:px-8">
        <p
          className="rise mx-auto inline-flex items-center gap-2 rounded-full border bg-surface/70 px-3.5 py-1.5 text-sm text-muted backdrop-blur"
          style={delay(0)}
        >
          <span className="size-1.5 rounded-full bg-ok" aria-hidden="true" />
          Free to start. No card.
        </p>

        <h1 className="display rise text-fade mx-auto mt-6 max-w-[16ch] text-[clamp(3.25rem,9vw,7rem)]" style={delay(1)}>
          One video.
          <span className="text-accent-grad block pb-[0.08em]">A week of posts.</span>
        </h1>

        <p className="rise mx-auto mt-7 max-w-[56ch] text-lg leading-relaxed text-muted sm:text-xl" style={delay(2)}>
          Paste a YouTube link. ScriptMatrix writes the X thread, LinkedIn post and newsletter in your voice, ties every
          line to the second you said it, and checks each quote against the real transcript.
        </p>

        <form onSubmit={submit} className="rise mx-auto mt-10 max-w-[660px] text-left" style={delay(3)} noValidate>
          <div className="card flex flex-col gap-2 p-2 focus-within:border-accent focus-within:shadow-[0_0_0_4px_color-mix(in_oklab,var(--accent)_22%,transparent)] sm:flex-row sm:items-center">
            <label htmlFor="hero-url" className="sr-only">
              YouTube link
            </label>
            <input
              id="hero-url"
              type="text"
              inputMode="url"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                if (error) setError("");
              }}
              placeholder="Paste a YouTube link"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? errorId : undefined}
              className="h-12 w-full min-w-0 rounded-[calc(var(--radius-surface)-6px)] border bg-paper px-4 text-base outline-none placeholder:text-muted sm:w-auto sm:flex-1 sm:border-transparent sm:bg-transparent"
            />
            <Button type="submit" variant="primary" size="lg">
              Write my posts
            </Button>
          </div>
          {error && (
            <p id={errorId} role="alert" className="mt-2.5 px-2 text-sm text-live">
              {error}
            </p>
          )}
          <p className="mt-3.5 px-2 text-center text-sm text-muted">
            Public YouTube videos work best.{" "}
            <Link href="/studio?mode=paste" className="font-medium text-accent underline underline-offset-4">
              Paste a transcript instead
            </Link>
          </p>
        </form>

        <div className="rise mt-14 text-left sm:mt-16" style={delay(5)}>
          <div className="card p-3 shadow-[var(--shadow-pop)] sm:p-5">
            <ProofDemo />
          </div>
        </div>
      </div>
    </section>
  );
}
