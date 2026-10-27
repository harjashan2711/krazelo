import { PLANS, type PlanId } from "@/lib/plans";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export interface Account {
  /** Supabase is set up, so accounts and quotas apply. */
  configured: boolean;
  userId: string | null;
  email: string | null;
  plan: PlanId;
  hasCustomer: boolean;
}

const ANONYMOUS: Account = {
  configured: false,
  userId: null,
  email: null,
  plan: "free",
  hasCustomer: false,
};

export const planLimit = (plan: PlanId): number => PLANS.find((p) => p.id === plan)?.videos ?? 0;

/** Who is calling, and on which plan. Cheap and safe to call when Supabase is not configured. */
export async function getAccount(): Promise<Account> {
  if (!isSupabaseConfigured()) return ANONYMOUS;

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return { ...ANONYMOUS, configured: true };

  const { data: profile } = await supabase
    .from("profiles")
    .select("plan, stripe_customer_id, subscription_status")
    .eq("id", claims.sub)
    .maybeSingle();

  // Only an active or trialing subscription unlocks a paid plan.
  const active = profile?.subscription_status === "active" || profile?.subscription_status === "trialing";
  const plan = (active ? profile?.plan : "free") as PlanId | undefined;

  return {
    configured: true,
    userId: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
    plan: plan === "creator" || plan === "pro" ? plan : "free",
    hasCustomer: Boolean(profile?.stripe_customer_id),
  };
}

const monthStartIso = () => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
};

/** Full generations this calendar month (UTC). */
export async function monthlyUsage(userId: string): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("usage_events")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("kind", "generation")
    .gte("created_at", monthStartIso());
  return count ?? 0;
}

type ServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * Count one full generation. Takes a client created while the request was still in scope, because
 * this runs later from inside the response stream, where request cookies are no longer reachable.
 */
export async function recordGeneration(supabase: ServerClient, userId: string): Promise<void> {
  await supabase.from("usage_events").insert({ user_id: userId, kind: "generation" });
}
