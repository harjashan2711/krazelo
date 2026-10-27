"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import type { AccountInfo } from "@/hooks/useAccount";
import { openBillingPortal, startCheckout } from "@/lib/billing-client";
import { cn } from "@/lib/utils";

export function AccountMenu({ account }: { account: AccountInfo | null }) {
  const [error, setError] = useState("");
  if (!account?.accountsEnabled) return null;

  if (!account.user) {
    return (
      <Link href="/login?next=/studio" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
        Sign in
      </Link>
    );
  }

  const { usage, plan } = account;
  const label = account.user.email ?? "Account";

  return (
    <details className="group relative">
      <summary className={cn(buttonVariants({ variant: "outline", size: "sm" }), "cursor-pointer list-none [&::-webkit-details-marker]:hidden")}>
        <span className="max-w-[10rem] truncate">{label}</span>
        <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="absolute right-0 z-50 mt-2 w-72 rounded-[var(--radius-surface)] border bg-surface p-4 shadow-[var(--shadow-pop)]">
        <p className="text-sm font-semibold capitalize">{plan} plan</p>
        <p className="mt-0.5 text-sm text-muted tabular">
          {usage.used} of {usage.limit} videos used this month
        </p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sage" aria-hidden="true">
          <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (usage.used / Math.max(1, usage.limit)) * 100)}%` }} />
        </div>

        <div className="mt-4 flex flex-col gap-1.5">
          {account.billingEnabled && plan === "free" && (
            <Button variant="primary" size="sm" onClick={async () => setError((await startCheckout("creator")) ?? "")}>
              Upgrade to Creator
            </Button>
          )}
          {account.billingEnabled && account.hasCustomer && (
            <Button variant="outline" size="sm" onClick={async () => setError((await openBillingPortal()) ?? "")}>
              Manage billing
            </Button>
          )}
          <form action="/auth/signout" method="post">
            <Button type="submit" variant="quiet" size="sm" className="w-full justify-start">
              Sign out
            </Button>
          </form>
        </div>
        {error && (
          <p role="alert" className="mt-2 text-sm text-live">
            {error}
          </p>
        )}
      </div>
    </details>
  );
}
