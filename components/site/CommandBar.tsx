"use client";

import { ArrowRight, Link2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { normalizeYoutubeInput } from "@/lib/transcript";

/** One input as the centre of the page: a YouTube link in, the studio out. */
export function CommandBar() {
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
    <form onSubmit={submit} className="s-cmd" noValidate>
      <label htmlFor="hero-url" className="sr-only">
        YouTube link
      </label>
      <div className="s-cmd-box">
        <span className="s-cmd-icon" aria-hidden="true">
          <Link2 size={18} />
        </span>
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
        />
        <button type="submit" className="s-btn s-btn-ink">
          Write my posts <ArrowRight size={16} className="s-arrow" aria-hidden="true" />
        </button>
      </div>
      {error && (
        <p id={errorId} role="alert" className="s-cmd-error">
          {error}
        </p>
      )}
      <div className="s-cmd-under">
        <span>Free to start. No card.</span>
        <Link href="/studio?mode=paste" className="s-link">
          Paste a transcript instead
        </Link>
        <Link href="#proof" className="s-link">
          See it on a sample talk
        </Link>
      </div>
    </form>
  );
}
