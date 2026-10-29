import { Wave } from "./Wave";

const STEPS = [
  { n: "01", title: "Paste a link", body: "A YouTube link or the transcript itself. Captions usually load in about a second." },
  { n: "02", title: "Watch it write", body: "Thread, LinkedIn, newsletter, hooks and clips stream in together. Edit while the rest arrives." },
  { n: "03", title: "Check and post", body: "Every line points back to its second. Copy it, open it in X or LinkedIn, or plan the week." },
];

export function HowBand() {
  return (
    <section id="how" aria-labelledby="how-h" className="s-forest s-section" data-nav-tone="forest">
      <div className="s-wrap">
        <span className="s-kicker" data-reveal>
          How it works
        </span>
        <h2 id="how-h" className="s-h2" style={{ marginTop: 16, maxWidth: "16ch" }} data-reveal>
          You talk once. It writes <em>all week.</em>
        </h2>
        <div data-reveal="2">
          <Wave />
        </div>
        <ol className="s-steps">
          {STEPS.map((s, i) => (
            <li key={s.n} className="s-step" data-reveal={String(i + 1)}>
              <span className="s-mono s-step-n">{s.n}</span>
              <h3 className="s-h3">{s.title}</h3>
              <p>{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
