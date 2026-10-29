import type { Metadata } from "next";
import { SharedView } from "@/components/share/SharedView";
import { SiteFooter, SiteHeader } from "@/components/landing/SiteChrome";
import { PRODUCT_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: "Shared posts",
  description: `A set of posts someone shared from ${PRODUCT_NAME}.`,
  // The posts live in the link itself, so there is nothing here for a search engine to index.
  robots: { index: false, follow: false },
};

export default function SharePage() {
  return (
    <>
      <SiteHeader />
      {/* The posts are read from the link after load, so the page holds a screen's height meanwhile and
          the footer never jumps into view and back out (CLS). */}
      <main className="min-h-[calc(100svh-64px)]">
        <SharedView />
      </main>
      <SiteFooter />
    </>
  );
}
