import Link from "next/link";
import { Check } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { PLANS } from "@/lib/plans";
import { cn } from "@/lib/utils";
import { PlanCta } from "./PlanCta";

export function Pricing({ heading = true }: { heading?: boolean }) {
  return (
    <section id="pricing" className="mx-auto w-full max-w-[1180px] px-4 py-20 sm:px-6 lg:px-8">
      {heading && (
        <>
          <p className="text-sm font-medium text-accent">Pricing</p>
          <h2 className="display mt-3 max-w-[18ch] text-[clamp(2.25rem,5vw,4rem)]">Start free. Pay when it earns its place.</h2>
          <p className="mt-5 max-w-[56ch] text-lg leading-relaxed text-muted">
            Paid plans are not open yet. The prices below are launch estimates and may change before they open. The free
            plan works today.
          </p>
        </>
      )}

      <div className={cn("grid gap-4 md:grid-cols-3", heading && "mt-12")}>
        {PLANS.map((plan) => (
          <div
            key={plan.id}
            className={cn(
              "card flex flex-col p-6 sm:p-8",
              plan.id === "creator" && "border-accent/50 shadow-[0_0_0_1px_color-mix(in_oklab,var(--accent)_30%,transparent),0_30px_70px_-30px_color-mix(in_oklab,var(--accent)_55%,transparent)]"
            )}
          >
            <h3 className="heading text-2xl">{plan.name}</h3>
            <p className="mt-1 text-sm text-muted">{plan.summary}</p>
            <p className="mt-6 flex items-baseline gap-1">
              <span className="display text-6xl tabular">${plan.price}</span>
              <span className="text-sm text-muted">/ month</span>
            </p>

            <ul className="mt-6 flex-1 space-y-2.5 text-sm">
              {plan.features.map((f) => (
                <li key={f.text} className="flex gap-2.5">
                  <Check className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden="true" />
                  <span>
                    {f.text}
                    {f.soon && <span className="ml-1.5 rounded-full bg-sage px-2 py-0.5 text-xs text-muted">soon</span>}
                  </span>
                </li>
              ))}
            </ul>

            {plan.id === "free" ? (
              <Link href="/studio" className={cn(buttonVariants({ variant: "primary", size: "lg" }), "mt-8 w-full")}>
                Start free
              </Link>
            ) : (
              <PlanCta plan={plan} />
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
