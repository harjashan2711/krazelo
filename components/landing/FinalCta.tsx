import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function FinalCta() {
  return (
    <section className="mx-auto w-full max-w-[1180px] px-4 pb-20 sm:px-6 lg:px-8">
      <div className="card relative isolate overflow-hidden px-6 py-14 text-center sm:px-12 sm:py-20">
        <div className="aurora" aria-hidden="true" />
        <div className="relative z-10">
          <h2 className="display text-fade mx-auto max-w-[14ch] text-[clamp(2.5rem,6vw,4.75rem)]">
            Paste one link and watch the first post appear.
          </h2>
          <Link href="/studio" className={cn(buttonVariants({ variant: "primary", size: "lg" }), "mt-10 rounded-full px-8")}>
            Open the studio
          </Link>
          <p className="mt-4 text-sm text-muted">Free to start. No card.</p>
        </div>
      </div>
    </section>
  );
}
