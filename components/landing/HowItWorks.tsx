import { Check } from "lucide-react";

const STEPS = [
  {
    n: "01",
    title: "Paste a link",
    body: "A YouTube link, or the transcript itself. Captions usually load in about a second.",
    visual: (
      <div className="flex h-11 items-center gap-2 rounded-[var(--radius-control)] border bg-paper px-3 font-mono text-sm text-muted">
        <span className="truncate">youtube.com/watch?v=eIho2S0ZahI</span>
        <span className="writing" aria-hidden="true" />
      </div>
    ),
  },
  {
    n: "02",
    title: "Watch it write",
    body: "The thread, LinkedIn post, hooks, clips and newsletter stream in together. Edit while the rest arrives.",
    visual: (
      <div className="space-y-2 rounded-[var(--radius-control)] border bg-paper p-3.5" aria-hidden="true">
        <div className="h-2.5 w-[92%] rounded-full bg-sage" />
        <div className="h-2.5 w-[78%] rounded-full bg-sage" />
        <div className="writing h-2.5 w-[46%] rounded-full bg-accent/50" />
      </div>
    ),
  },
  {
    n: "03",
    title: "Copy and post",
    body: "Each post is shaped for where it goes, with the character counts X and LinkedIn actually use.",
    visual: (
      <div className="flex h-11 items-center justify-between rounded-[var(--radius-control)] border bg-paper px-3 text-sm" aria-hidden="true">
        <span className="font-mono text-xs tabular text-muted">148/280</span>
        <span className="flex items-center gap-1.5 rounded-full bg-ok-soft px-2.5 py-0.5 text-xs font-semibold text-ok">
          <Check className="size-3" /> Copied
        </span>
      </div>
    ),
  },
];

export function HowItWorks() {
  return (
    <section id="how" className="mx-auto w-full max-w-[1180px] px-4 py-20 sm:px-6 lg:px-8">
      <p className="text-sm font-medium text-accent">How it works</p>
      <h2 className="display mt-3 max-w-[16ch] text-[clamp(2.25rem,5vw,4rem)]">From link to post in three moves.</h2>

      <ol className="mt-10 grid gap-4 md:grid-cols-3">
        {STEPS.map((step) => (
          <li key={step.n} className="card card-interactive flex flex-col p-6">
            <span className="font-mono text-sm tabular text-muted">{step.n}</span>
            <h3 className="heading mt-4 text-2xl">{step.title}</h3>
            <p className="mt-2 flex-1 text-base leading-relaxed text-muted">{step.body}</p>
            <div className="mt-6">{step.visual}</div>
          </li>
        ))}
      </ol>
    </section>
  );
}
