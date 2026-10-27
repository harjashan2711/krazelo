import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function FinalCta() {
  return (
    <section className="bg-studio text-on-studio">
      <div className="mx-auto flex w-full max-w-[1240px] flex-col items-start gap-8 px-4 py-20 sm:px-6 md:flex-row md:items-end md:justify-between lg:px-8">
        <h2 className="display max-w-[16ch] text-[clamp(2.25rem,5.6vw,4.25rem)]">
          Paste one link and watch the first post appear.
        </h2>
        <Link href="/studio" className={cn(buttonVariants({ variant: "primary", size: "lg" }))}>
          Open the studio
        </Link>
      </div>
    </section>
  );
}
