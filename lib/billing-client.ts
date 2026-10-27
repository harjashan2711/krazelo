/** Start a Stripe Checkout session for a paid plan, then send the browser there. */
export async function startCheckout(plan: "creator" | "pro"): Promise<string | null> {
  try {
    const res = await fetch("/api/billing/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan }),
    });
    const data = (await res.json()) as { url?: string; error?: string };
    if (res.ok && data.url) {
      window.location.href = data.url;
      return null;
    }
    return data.error ?? "Couldn't start checkout. Try again.";
  } catch {
    return "Couldn't reach the server. Check your connection and try again.";
  }
}

export async function openBillingPortal(): Promise<string | null> {
  try {
    const res = await fetch("/api/billing/portal", { method: "POST" });
    const data = (await res.json()) as { url?: string; error?: string };
    if (res.ok && data.url) {
      window.location.href = data.url;
      return null;
    }
    return data.error ?? "Couldn't open billing. Try again.";
  } catch {
    return "Couldn't reach the server. Check your connection and try again.";
  }
}
