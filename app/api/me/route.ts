import { connection, NextResponse } from "next/server";
import { getAccount, monthlyUsage, planLimit } from "@/lib/server/account";
import { isBillingConfigured } from "@/lib/stripe";

export async function GET() {
  // Always answer per request. Without this, a build with no Supabase settings would prerender
  // the signed-out answer and serve it to everyone.
  await connection();
  const account = await getAccount();
  const used = account.userId ? await monthlyUsage(account.userId) : 0;

  return NextResponse.json({
    accountsEnabled: account.configured,
    billingEnabled: isBillingConfigured(),
    user: account.userId ? { email: account.email } : null,
    plan: account.plan,
    hasCustomer: account.hasCustomer,
    usage: { used, limit: planLimit(account.plan) },
  });
}
