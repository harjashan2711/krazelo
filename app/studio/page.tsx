import type { Metadata } from "next";
import { Suspense } from "react";
import { Studio } from "@/components/studio/Studio";

export const metadata: Metadata = {
  title: "Studio",
  description: "Paste a YouTube link or transcript and edit the posts as they are written.",
};

export default function StudioPage() {
  // useSearchParams needs a Suspense boundary so the rest of the shell can prerender.
  return (
    <Suspense fallback={<div className="min-h-screen" aria-busy="true" />}>
      <Studio />
    </Suspense>
  );
}
