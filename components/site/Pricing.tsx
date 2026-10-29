import { Check } from "lucide-react";
import Link from "next/link";
import { PlanCta } from "@/components/landing/PlanCta";
import { PLANS } from "@/lib/plans";

export function Pricing() {
  return (
    <section id="pricing" aria-labelledby="pricing-h" className="s-section" style={{ background: "var(--sage)" }}>
      <div className="s-wrap">
        <div className="s-wide-head" style={{ marginBottom: 0 }}>
          <div data-reveal>
            <span className="s-kicker">Pricing</span>
            <h2 id="pricing-h" className="s-h2" style={{ marginTop: 16 }}>
              Start free. Pay when it earns its place.
            </h2>
          </div>
          <p className="s-lead" data-reveal="2">
            Paid plans are not open yet. The prices below are launch estimates and may change before they open. The free plan works today.
          </p>
        </div>
        <div className="s-plans">
          {PLANS.map((plan, i) => (
            <article key={plan.id} className="s-plan" data-featured={plan.id === "creator"} data-reveal={String(i + 1)} aria-labelledby={`plan-${plan.id}`}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
                <h3 id={`plan-${plan.id}`} className="s-h3">
                  {plan.name}
                </h3>
                <span className="s-mono" style={{ color: "var(--muted)" }}>
                  {plan.videos} VIDEOS / MONTH
                </span>
              </div>
              <p style={{ marginTop: 6, color: "var(--muted)", fontSize: 15 }}>{plan.summary}</p>
              <p className="s-price">
                ${plan.price}
                <span className="s-mono" style={{ fontSize: 13, letterSpacing: 0, color: "var(--muted)", marginLeft: 8 }}>
                  / month
                </span>
              </p>
              <ul>
                {plan.features.map((f) => (
                  <li key={f.text}>
                    <Check size={15} aria-hidden="true" />
                    <span>
                      {f.text}
                      {f.soon && <span className="s-soon">soon</span>}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="s-plan-cta" data-plan={plan.id === "free" ? undefined : ""}>
                {plan.id === "free" ? (
                  <Link href="/studio" className="s-btn s-btn-ink" style={{ width: "100%" }}>
                    Start free
                  </Link>
                ) : (
                  <PlanCta plan={plan} />
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
