import type { Metadata } from "next";
import { Suspense } from "react";
import { Studio } from "@/components/studio/Studio";

export const metadata: Metadata = {
  title: "Studio",
  description: "Paste a YouTube link or transcript and edit the posts as they are written.",
  // The studio and anything saved in it belong to the person using it, not to search results.
  robots: { index: false },
};

// One page serves /studio and /studio/<id>. Moving between the two addresses while working is
// then a change of address inside the same page, so the open work is never remounted.
async function Work({ params }: { params: Promise<{ id?: string[] }> }) {
  const { id } = await params;
  return <Studio initialId={id?.[0]} />;
}

export default function StudioPage({ params }: { params: Promise<{ id?: string[] }> }) {
  // `params` is request data and the studio reads search params, so both sit under this boundary.
  return (
    <Suspense fallback={<div className="min-h-screen" aria-busy="true" />}>
      <Work params={params} />
    </Suspense>
  );
}
