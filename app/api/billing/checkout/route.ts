import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/server/account";
import { getStripe, isBillingConfigured, priceIdFor, siteUrl } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

const bodySchema = z.object({ plan: z.enum(["creator", "pro"]) });

export async function POST(req: Request) {
  const stripe = getStripe();
  const admin = createAdminClient();
  if (!stripe || !admin || !isBillingConfigured()) {
    return NextResponse.json({ error: "Paid plans are not open yet." }, { status: 503 });
  }

  const account = await getAccount();
  if (!account.userId) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose a plan." }, { status: 400 });
  const price = priceIdFor(parsed.data.plan);
  if (!price) return NextResponse.json({ error: "That plan is not available." }, { status: 503 });

  // Reuse the customer if this user has one, otherwise create it once.
  const { data: profile } = await admin
    .from("profiles")
    .select("stripe_customer_id")
    .eq("id", account.userId)
    .maybeSingle();

  let customerId = profile?.stripe_customer_id ?? null;
  if (!customerId) {
    const customer = await stripe.customers.create(
      { email: account.email ?? undefined },
      { idempotencyKey: `scriptmatrix-customer-${account.userId}` }
    );
    customerId = customer.id;
    await admin.from("profiles").update({ stripe_customer_id: customerId }).eq("id", account.userId);
  }

  const base = siteUrl(req);
  // No payment_method_types: Stripe picks eligible methods from the Dashboard settings.
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    client_reference_id: account.userId,
    line_items: [{ price, quantity: 1 }],
    success_url: `${base}/studio?upgraded=1`,
    cancel_url: `${base}/#pricing`,
    integration_identifier: "scriptmatrix-checkout-kqvzxmrt",
  });

  return NextResponse.json({ url: session.url });
}
