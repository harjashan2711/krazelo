"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { extractVideoId } from "@/lib/transcript";
import { ProofDemo } from "./ProofDemo";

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
    if (!extractVideoId(value)) {
      setError("That doesn't look like a YouTube link. Try one that contains watch?v= or youtu.be.");
      return;
    }
    router.push(`/studio?url=${encodeURIComponent(value)}&go=1`);
  };

  return (
    <section className="mx-auto w-full max-w-[1240px] px-4 pb-16 pt-10 sm:px-6 md:pt-14 lg:px-8">
      <h1 className="display max-w-[26ch] text-[clamp(2.6rem,6.3vw,4.9rem)]">
        Posts that trace back to the second you said them.
      </h1>
      <p className="mt-6 max-w-[58ch] text-lg leading-relaxed text-muted">
        Paste a YouTube link. ScriptMatrix writes the X thread, LinkedIn post and newsletter in your voice, ties every
        line to the moment you said it, and checks each quote against the real transcript.
      </p>

      <form onSubmit={submit} className="mt-8 max-w-[640px]" noValidate>
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="flex-1">
            <label htmlFor="hero-url" className="sr-only">
              YouTube link
            </label>
            <input
              id="hero-url"
              type="url"
              inputMode="url"
              autoComplete="off"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                if (error) setError("");
              }}
              placeholder="https://www.youtube.com/watch?v=…"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? errorId : undefined}
              className="h-12 w-full rounded-[var(--radius-control)] border bg-surface px-4 text-base placeholder:text-muted focus:border-accent"
            />
          </div>
          <Button type="submit" variant="primary" size="lg">
            Write my posts
          </Button>
        </div>
        {error && (
          <p id={errorId} role="alert" className="mt-2 text-sm text-live">
            {error}
          </p>
        )}
        <p className="mt-3 text-sm text-muted">
          Free to start, no card. Public YouTube videos work best.{" "}
          <Link href="/studio?mode=paste" className="font-medium text-accent underline underline-offset-4">
            Paste a transcript instead
          </Link>
        </p>
      </form>

      <div className="mt-10">
        <ProofDemo />
      </div>
    </section>
  );
}
