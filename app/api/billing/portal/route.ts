import { NextResponse } from "next/server";
import { getAccount } from "@/lib/server/account";
import { getStripe, siteUrl } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(req: Request) {
  const stripe = getStripe();
  const admin = createAdminClient();
  if (!stripe || !admin) return NextResponse.json({ error: "Billing is not set up." }, { status: 503 });

  const account = await getAccount();
  if (!account.userId) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  const { data: profile } = await admin
    .from("profiles")
    .select("stripe_customer_id")
    .eq("id", account.userId)
    .maybeSingle();
  if (!profile?.stripe_customer_id) {
    return NextResponse.json({ error: "There is no subscription to manage yet." }, { status: 404 });
  }

  const session = await stripe.billingPortal.sessions.create({
    customer: profile.stripe_customer_id,
    return_url: `${siteUrl(req)}/studio`,
  });
  return NextResponse.json({ url: session.url });
}
