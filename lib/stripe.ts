import Stripe from "stripe";
import type { PlanId } from "./plans";

// One instance per server process, created on first use. Billing is optional: with no key the
// helpers return null and the routes answer 503.
let client: Stripe | null = null;

export function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  client ??= new Stripe(key);
  return client;
}

export function isBillingConfigured(): boolean {
  return Boolean(
    process.env.STRIPE_SECRET_KEY &&
      process.env.STRIPE_WEBHOOK_SECRET &&
      process.env.STRIPE_PRICE_CREATOR &&
      process.env.STRIPE_PRICE_PRO &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

export function priceIdFor(plan: Exclude<PlanId, "free">): string | undefined {
  return plan === "creator" ? process.env.STRIPE_PRICE_CREATOR : process.env.STRIPE_PRICE_PRO;
}

export function planForPrice(priceId: string | undefined): PlanId {
  if (priceId && priceId === process.env.STRIPE_PRICE_CREATOR) return "creator";
  if (priceId && priceId === process.env.STRIPE_PRICE_PRO) return "pro";
  return "free";
}

export function siteUrl(req: Request): string {
  return process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
}
