"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { useAccount } from "@/hooks/useAccount";
import { startCheckout } from "@/lib/billing-client";
import type { Plan } from "@/lib/plans";
import { cn } from "@/lib/utils";

/** The call to action under a paid plan. It stays honest about whether billing is switched on. */
export function PlanCta({ plan }: { plan: Plan }) {
  const account = useAccount();
  const [error, setError] = useState("");

  if (plan.id === "free") return null;

  const soon = (
    <p className="mt-8 rounded-[var(--radius-control)] bg-sage px-4 py-3 text-center text-sm text-muted">
      Opens soon. Start on Free today.
    </p>
  );

  if (!account?.billingEnabled) return soon;

  if (!account.user) {
    return (
      <Link href="/login?next=/%23pricing" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "mt-8 w-full")}>
        Sign in to upgrade
      </Link>
    );
  }

  if (account.plan === plan.id) {
    return <p className="mt-8 rounded-[var(--radius-control)] bg-ok-soft px-4 py-3 text-center text-sm font-medium text-ok">Your current plan</p>;
  }

  return (
    <div className="mt-8">
      <Button
        variant="primary"
        size="lg"
        className="w-full"
        onClick={async () => setError((await startCheckout(plan.id as "creator" | "pro")) ?? "")}
      >
        Upgrade to {plan.name}
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-live">
          {error}
        </p>
      )}
    </div>
  );
}
