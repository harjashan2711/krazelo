"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { normalizeYoutubeInput } from "@/lib/transcript";
import { Mark } from "./Mark";

const NAV = [
  { href: "#how", label: "How it works" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "FAQ" },
];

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
    <section aria-labelledby="pr-title" className="relative">
      <header className="pr-head">
        <Link href="/" aria-label="ScriptMatrix home" className="pr-mark">
          <Mark />
          ScriptMatrix
        </Link>
        <nav aria-label="Main" className="pr-tab">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="pr-link">
              {item.label}
            </Link>
          ))}
        </nav>
        <Link href="/studio" className="pr-head-action pr-link">
          Open studio
        </Link>
      </header>

      <div className="pr-mosaic">
        <div className="t-photo-wide">
          <Image
            src="/landing/reporter-1.jpg"
            fill
            sizes="(max-width: 860px) 66vw, 34vw"
            alt="A court reporter in 1925 writing the testimony of a court martial into a ledger"
            style={{ objectPosition: "50% 66%" }}
            priority
          />
        </div>
        <div className="t-mint" />
        <div className="t-tape pr-tape">
          <Image
            src="/landing/tape.jpg"
            fill
            sizes="(max-width: 860px) 66vw, 17vw"
            alt="A reel-to-reel tape recorder with its two reels and level meters"
          />
        </div>
        <div className="t-ink" />
        <div className="t-steno">
          <Image
            src="/landing/steno.jpg"
            fill
            sizes="(max-width: 860px) 66vw, 17vw"
            alt="A 1965 magazine advertisement for machine shorthand, showing a stenotype operator"
            style={{ objectPosition: "50% 60%" }}
          />
        </div>
        <div className="t-grey" />
        <div className="t-photo-b">
          <Image
            src="/landing/reporter-2.jpg"
            fill
            sizes="(max-width: 860px) 66vw, 17vw"
            alt="The same court reporter looking up from his ledger"
            style={{ objectPosition: "52% 52%" }}
          />
        </div>
        <div className="t-light">
          <video
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            poster="/landing/typing-poster.jpg"
            width={854}
            height={480}
            aria-hidden="true"
            style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 70%", filter: "grayscale(1) contrast(1.05)" }}
          >
            <source src="/landing/typing.webm" type="video/webm" />
          </video>
        </div>
        <div className="t-grey-b" />
      </div>

      <div className="pr-grid pr-hero-body">
        <h1 id="pr-title" className="pr-hero-title">
          <span className="pr-line">
            <span>One video.</span>
          </span>
          <span className="pr-line">
            <span>A week of posts.</span>
          </span>
        </h1>

        <div className="pr-hero-left">
          <p className="pr-lead">
            Paste a YouTube link and get the thread, the LinkedIn post and the newsletter, each line tied to the second you said it.
          </p>

          <form onSubmit={submit} className="pr-form" noValidate>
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
              className="pr-field"
            />
            <button type="submit" className="pr-btn">
              Write my posts
            </button>
            {error && (
              <p id={errorId} role="alert" className="pr-error">
                {error}
              </p>
            )}
            <p className="pr-small" style={{ marginTop: 14, color: "var(--pr-muted)" }}>
              Free to start, no card. Public videos work best.{" "}
              <Link href="/studio?mode=paste" className="pr-link" style={{ color: "var(--pr-ink)" }}>
                Paste a transcript instead
              </Link>
            </p>
          </form>
        </div>
      </div>
    </section>
  );
}
