import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/landing/SiteChrome";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// The root layout's template adds " · Krazelo".
export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1180px] px-4 py-24 sm:px-6 lg:px-8">
        <h1 className="display max-w-[14ch] text-[clamp(2.5rem,6vw,4.5rem)]">That page isn&apos;t in the transcript.</h1>
        <p className="mt-5 max-w-[48ch] text-lg text-muted">The link may be old, or the address mistyped.</p>
        <div className="mt-8 flex gap-3">
          <Link href="/" className={cn(buttonVariants({ variant: "ink", size: "lg" }))}>
            Back to the home page
          </Link>
          <Link href="/studio" className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>
            Open the studio
          </Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
