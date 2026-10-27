// Single source of truth for plans. The prices are launch estimates (see PLAN.md) and are not
// charged anywhere yet: billing is wired in once Stripe keys exist.

export type PlanId = "free" | "creator" | "pro";

export interface Plan {
  id: PlanId;
  name: string;
  /** Monthly price in US dollars. */
  price: number;
  /** Videos per month. */
  videos: number;
  summary: string;
  features: Array<{ text: string; soon?: boolean }>;
}

export const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    price: 0,
    videos: 3,
    summary: "Try it on a few videos.",
    features: [
      { text: "3 videos a month" },
      { text: "X thread, LinkedIn post, hooks, clips and newsletter" },
      { text: "YouTube links and pasted transcripts" },
      { text: "One saved voice" },
      { text: "History kept in this browser" },
    ],
  },
  {
    id: "creator",
    name: "Creator",
    price: 12,
    videos: 30,
    summary: "For a weekly publishing habit.",
    features: [
      { text: "30 videos a month" },
      { text: "Three saved voices" },
      { text: "Audio and video uploads up to 60 minutes", soon: true },
      { text: "History synced across devices", soon: true },
      { text: "Export to Markdown and SRT" },
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: 29,
    videos: 100,
    summary: "For teams and daily publishers.",
    features: [
      { text: "100 videos a month" },
      { text: "Unlimited saved voices" },
      { text: "Uploads up to 3 hours", soon: true },
      { text: "Priority generation", soon: true },
      { text: "Everything in Creator" },
    ],
  },
];
