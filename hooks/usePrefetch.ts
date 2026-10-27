"use client";

import { useEffect, useState } from "react";
import { extractVideoId } from "@/lib/transcript";

export interface Prefetch {
  status: "idle" | "loading" | "ready" | "unavailable";
  title?: string;
  author?: string;
  durationSec?: number;
}

interface Result extends Prefetch {
  videoId: string;
}

/**
 * Warms the server's transcript cache as soon as a valid YouTube link is typed or pasted, so by
 * the time the user presses Generate the transcript is usually already there.
 */
export function usePrefetch(url: string, enabled: boolean): Prefetch {
  const videoId = enabled ? extractVideoId(url) : null;
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    if (!videoId) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/source", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url }),
          signal: controller.signal,
        });
        const data = (await res.json()) as {
          ready?: boolean;
          title?: string;
          author?: string;
          durationSec?: number;
        };
        setResult({
          videoId,
          status: data.ready ? "ready" : "unavailable",
          title: data.title,
          author: data.author,
          durationSec: data.durationSec,
        });
      } catch {
        // Aborted or offline: stay in the loading state; Generate still works.
      }
    }, 450);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [videoId, url]);

  if (!videoId) return { status: "idle" };
  if (result?.videoId === videoId) return result;
  return { status: "loading" };
}
