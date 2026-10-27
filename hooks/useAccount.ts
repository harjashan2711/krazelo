"use client";

import { useEffect, useState } from "react";
import type { PlanId } from "@/lib/plans";

export interface AccountInfo {
  accountsEnabled: boolean;
  billingEnabled: boolean;
  user: { email: string | null } | null;
  plan: PlanId;
  hasCustomer: boolean;
  usage: { used: number; limit: number };
}

/** Who is signed in and what plan they are on. `null` until the first answer arrives. */
export function useAccount(): AccountInfo | null {
  const [account, setAccount] = useState<AccountInfo | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/me")
      .then((res) => (res.ok ? (res.json() as Promise<AccountInfo>) : null))
      .then((data) => {
        if (!cancelled) setAccount(data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  return account;
}
