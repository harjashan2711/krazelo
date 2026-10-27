import type { Metadata } from "next";
import { SharedView } from "@/components/share/SharedView";
import { SiteFooter, SiteHeader } from "@/components/landing/SiteChrome";

export const metadata: Metadata = {
  title: "Shared posts",
  description: "A set of posts someone shared from ScriptMatrix.",
  // The posts live in the link itself, so there is nothing here for a search engine to index.
  robots: { index: false, follow: false },
};

export default function SharePage() {
  return (
    <>
      <SiteHeader />
      <main>
        <SharedView />
      </main>
      <SiteFooter />
    </>
  );
}
