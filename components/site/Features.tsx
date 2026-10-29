import { Check } from "lucide-react";
import { ProofDemo } from "@/components/landing/ProofDemo";
import { formatTimecode } from "@/lib/format";
import { DEMO_QUOTES, sampleClips, SAMPLE_TRANSCRIPT } from "@/lib/mock-fixtures";
import { verifyQuote } from "@/lib/verification";
import { FormatTabs } from "./FormatTabs";
import { Window } from "./Window";

const CORPUS = SAMPLE_TRANSCRIPT.map((s) => s.text).join(" ");

// Judged by the same function the studio uses, so the page cannot flatter itself.
const VERDICTS = [
  ...sampleClips()
    .slice(0, 3)
    .map((c) => ({ at: formatTimecode(c.startSec), quote: c.quote, verdict: c.verification })),
  ...DEMO_QUOTES.slice(1).map((c) => ({ at: "—", quote: c.quote, verdict: verifyQuote(c.quote, CORPUS) })),
];

function Ticks({ items }: { items: string[] }) {
  return (
    <ul className="s-ticks">
      {items.map((t) => (
        <li key={t}>
          <Check size={16} aria-hidden="true" />
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}

export function Features() {
  return (
    <>
      <section id="proof" aria-labelledby="proof-h" className="s-section">
        <div className="s-wrap">
          <div className="s-wide-head">
            <div data-reveal>
              <span className="s-kicker">The live strip</span>
              <h2 id="proof-h" className="s-h2" style={{ marginTop: 16 }}>
                Every post cites the second it came from.
              </h2>
            </div>
            <p className="s-lead" data-reveal="2">
              Drag the playhead through the sample talk. The sentence you said sits beside the post it became, so you can check any line
              before it goes out.
            </p>
          </div>
          <div className="s-backdrop" data-reveal="window">
            <Window title="studio — source strip">
              <ProofDemo />
            </Window>
          </div>
        </div>
      </section>

      <section aria-labelledby="check-h" className="s-section" style={{ paddingTop: 0 }}>
        <div className="s-wrap s-feature">
          <div className="s-feature-copy">
            <span className="s-kicker" data-reveal>
              Quote check
            </span>
            <h2 id="check-h" className="s-h2" data-reveal>
              Quotes checked, word for word.
            </h2>
            <p className="s-lead" data-reveal="2">
              Every clip quote is compared with the real transcript before you read it. Reworded lines are marked, invented ones are caught.
            </p>
            <div data-reveal="3">
              <Ticks
                items={[
                  "Verified: the exact words are in the transcript",
                  "Paraphrased: close, but reworded",
                  "Not found: never said, so never posted as a quote",
                ]}
              />
            </div>
          </div>
          <div className="s-backdrop" data-reveal="window">
            <Window title="clips — quote check">
              <ul className="s-verdicts">
                {VERDICTS.map((v) => (
                  <li key={v.quote}>
                    <span className="s-mono" style={{ color: "var(--muted)", paddingTop: 2 }}>
                      {v.at}
                    </span>
                    <q>{v.quote}</q>
                    <span className="s-badge" data-v={v.verdict}>
                      {v.verdict}
                    </span>
                  </li>
                ))}
              </ul>
            </Window>
          </div>
        </div>
      </section>

      <section aria-labelledby="formats-h" className="s-section" style={{ paddingTop: 0 }}>
        <div className="s-wrap s-feature" data-flip="true">
          <div className="s-feature-copy">
            <span className="s-kicker" data-reveal>
              Five formats
            </span>
            <h2 id="formats-h" className="s-h2" data-reveal>
              Shaped for where it gets posted.
            </h2>
            <p className="s-lead" data-reveal="2">
              Threads counted the way X counts, LinkedIn cut at the fold, a newsletter with a subject line. Hooks and clip moments come with
              them.
            </p>
            <div data-reveal="3">
              <Ticks items={["Edit in place, refine any single post", "Your voice from a sample you paste", "Copy, open in X or LinkedIn, or plan the week"]} />
            </div>
          </div>
          <div className="s-backdrop" data-reveal="window">
            <Window title="studio — sample talk">
              <FormatTabs />
            </Window>
          </div>
        </div>
      </section>
    </>
  );
}
