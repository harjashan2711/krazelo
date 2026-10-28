import { formatTimecode } from "@/lib/format";
import { DEMO_QUOTES, sampleClips, SAMPLE_TRANSCRIPT } from "@/lib/mock-fixtures";
import { verifyQuote } from "@/lib/verification";

const CORPUS = SAMPLE_TRANSCRIPT.map((s) => s.text).join(" ");

const MEANING = {
  Verified: "These exact words are in the transcript.",
  Paraphrased: "Close to what was said, but reworded.",
  "Not found": "Nothing like this was said.",
} as const;

// Judged by the same function the studio uses, so the page cannot flatter itself.
const CLIP_ROWS = sampleClips()
  .slice(1, 4)
  .map((c) => ({ at: formatTimecode(c.startSec), quote: c.quote, verdict: c.verification }));

const REJECTED_ROWS = DEMO_QUOTES.slice(1).map((c) => ({
  at: "",
  quote: c.quote,
  verdict: verifyQuote(c.quote, CORPUS),
}));

function Row({ at, quote, verdict }: { at: string; quote: string; verdict: keyof typeof MEANING }) {
  return (
    <tr>
      <td className="pr-small" style={{ fontVariantNumeric: "tabular-nums" }} colSpan={1}>
        {at}
      </td>
      <td className="pr-q">“{quote}”</td>
      <td>
        <span className="pr-verdict" data-v={verdict}>
          {verdict}
        </span>
      </td>
      <td className="r pr-small" style={{ color: "var(--pr-muted)" }}>
        {MEANING[verdict]}
      </td>
    </tr>
  );
}

export function QuoteCheck() {
  return (
    <section id="checked" aria-labelledby="qc-h" className="pr-sec">
      <div className="pr-grid">
        <h2 id="qc-h" className="pr-h2" style={{ gridColumn: "1 / 8" }} data-r>
          <span>Quotes checked</span>
          <span style={{ paddingLeft: "calc((100% - 5 * var(--g)) / 7 * 2 + var(--g) * 2)" }}>word for word.</span>
        </h2>
        <div className="pr-table-wrap" data-r="2">
          <table className="pr-table">
            <caption className="sr-only">Quotes from the sample talk and what the check says about each one</caption>
            <colgroup>
              <col style={{ width: "12%" }} />
              <col style={{ width: "42%" }} />
              <col style={{ width: "14%" }} />
              <col style={{ width: "32%" }} />
            </colgroup>
            <thead>
              <tr>
                <th scope="col">Said at</th>
                <th scope="col">Line</th>
                <th scope="col">Check</th>
                <th scope="col" className="r">
                  What it means
                </th>
              </tr>
            </thead>
            <tbody>
              {CLIP_ROWS.map((r) => (
                <Row key={r.quote} at={r.at} quote={r.quote} verdict={r.verdict} />
              ))}
              <tr className="pr-gap" aria-hidden="true">
                <td colSpan={4} />
              </tr>
              {REJECTED_ROWS.map((r) => (
                <Row key={r.quote} at="Not said" quote={r.quote} verdict={r.verdict} />
              ))}
            </tbody>
          </table>
          <p className="pr-small" style={{ marginTop: 20, color: "var(--pr-muted)", maxWidth: "60ch" }}>
            Verified means the words are in the transcript. Not found means they are not, so you know before you post. Stock phrases like
            “game-changer” are flagged in the editor and rewritten from what was actually said.
          </p>
        </div>
      </div>
    </section>
  );
}
