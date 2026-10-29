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

// Components that mount together (the two paid plans on the pricing table) share one request.
// It is forgotten once answered, so a later visit still asks afresh.
let inFlight: Promise<AccountInfo | null> | null = null;

function loadAccount(): Promise<AccountInfo | null> {
  inFlight ??= fetch("/api/me")
    .then((res) => (res.ok ? (res.json() as Promise<AccountInfo>) : null))
    .catch(() => null)
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/** Who is signed in and what plan they are on. `null` until the first answer arrives. */
export function useAccount(): AccountInfo | null {
  const [account, setAccount] = useState<AccountInfo | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadAccount().then((data) => {
      if (!cancelled) setAccount(data);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return account;
}
