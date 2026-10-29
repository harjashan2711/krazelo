import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { getStripe, planForPrice } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { PRODUCT_NAME } from "@/lib/site";

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

const customerId = (c: string | Stripe.Customer | Stripe.DeletedCustomer | null): string | null =>
  typeof c === "string" ? c : (c?.id ?? null);

/** Copy a subscription's state onto the profile that owns its Stripe customer. */
async function syncSubscription(admin: Admin, sub: Stripe.Subscription) {
  const customer = customerId(sub.customer);
  if (!customer) return;

  const item = sub.items.data[0];
  const ended = sub.status === "canceled" || sub.status === "incomplete_expired";
  const periodEnd = item?.current_period_end;

  const { error } = await admin
    .from("profiles")
    .update({
      plan: ended ? "free" : planForPrice(item?.price.id),
      stripe_subscription_id: ended ? null : sub.id,
      subscription_status: sub.status,
      current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
    })
    .eq("stripe_customer_id", customer);
  if (error) throw new Error(`profile update failed: ${error.message}`);
}

export async function POST(req: Request) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const admin = createAdminClient();
  if (!stripe || !secret || !admin) return NextResponse.json({ error: "Billing is not set up." }, { status: 503 });

  const signature = req.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing signature." }, { status: 400 });

  // The raw body is needed for the signature check, so read it as text, never as parsed JSON.
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, secret);
  } catch {
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;
        // Tie the Stripe customer to our user. Later events resolve through this customer id.
        if (session.mode === "subscription" && session.client_reference_id) {
          const customer = customerId(session.customer);
          if (customer) {
            await admin.from("profiles").update({ stripe_customer_id: customer }).eq("id", session.client_reference_id);
          }
        }
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        await syncSubscription(admin, event.data.object);
        break;

      // Failed payments surface as customer.subscription.updated (past_due); these are for the logs.
      case "invoice.payment_failed":
      case "invoice.paid":
      case "charge.refunded":
      case "charge.dispute.created":
        console.warn(`[${PRODUCT_NAME}] stripe ${event.type} ${event.id}`);
        break;

      default:
        break;
    }
  } catch (err) {
    console.error(`[${PRODUCT_NAME}] webhook handler failed:`, err);
    // A non-2xx makes Stripe retry, and every handler above is safe to run twice.
    return NextResponse.json({ error: "Handler failed." }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
