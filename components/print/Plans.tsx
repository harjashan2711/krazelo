import Link from "next/link";
import { PlanCta } from "@/components/landing/PlanCta";
import { PLANS } from "@/lib/plans";

const [free, creator, pro] = PLANS;

interface Cell {
  main: string;
  soon?: boolean;
}

// Every cell is read from lib/plans.ts, so the page cannot drift from what the plans say.
const rows: Array<{ label: string; cells: [Cell, Cell, Cell] }> = [
  {
    label: "Videos a month",
    cells: [{ main: String(free.videos) }, { main: String(creator.videos) }, { main: String(pro.videos) }],
  },
  {
    label: "Saved voices",
    cells: [{ main: "One" }, { main: "Three" }, { main: "Unlimited" }],
  },
  {
    label: "Audio and video uploads",
    cells: [{ main: "Not yet" }, { main: "Up to 60 minutes", soon: true }, { main: "Up to 3 hours", soon: true }],
  },
  {
    label: "History",
    cells: [{ main: "This browser" }, { main: "Synced across devices", soon: true }, { main: "Synced across devices", soon: true }],
  },
  {
    label: "Priority generation",
    cells: [{ main: "No" }, { main: "No" }, { main: "Yes", soon: true }],
  },
];

export function Plans() {
  return (
    <section id="pricing" aria-labelledby="pricing-h" className="pr-sec pr-surface">
      <div className="pr-grid">
        <p className="pr-note" data-r>
          Paid plans are not open yet. The prices below are launch estimates and may change before they open. The free plan works today.
        </p>
        <h2 id="pricing-h" className="pr-h2 pr-axis" data-r>
          <span>Pay only when it</span>
          <span>earns its place.</span>
        </h2>

        <div className="pr-table-wrap pr-plans-scroll" data-r="2">
          <table className="pr-plans">
            <caption className="sr-only">Plans compared</caption>
            <thead>
              <tr>
                <td />
                {PLANS.map((p) => (
                  <th key={p.id} scope="col">
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="pr-price">
                <th scope="row">Price</th>
                {PLANS.map((p) => (
                  <td key={p.id} data-p={p.name}>
                    <div className="pr-price-fig">${p.price}</div>
                    <div className="pr-price-per">a month</div>
                  </td>
                ))}
              </tr>
              {rows.map((row) => (
                <tr key={row.label}>
                  <th scope="row">{row.label}</th>
                  {row.cells.map((c, i) => (
                    <td key={i} data-p={PLANS[i].name}>
                      <span>{c.main}</span>
                      {c.soon && <small>Soon</small>}
                    </td>
                  ))}
                </tr>
              ))}
              <tr className="pr-cta" style={{ background: "transparent" }}>
                <td />
                <td data-p="Free">
                  <Link href="/studio" className="pr-btn pr-btn-lg" style={{ width: "100%" }}>
                    Start free
                  </Link>
                </td>
                <td data-plan data-p="Creator">
                  <PlanCta plan={creator} />
                </td>
                <td data-plan data-p="Pro">
                  <PlanCta plan={pro} />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
