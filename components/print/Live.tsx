import { ProofDemo } from "@/components/landing/ProofDemo";

/** The live thing: drag the playhead and see the second that became each post. */
export function Live() {
  return (
    <section id="proof" aria-labelledby="live-h" className="pr-sec pr-surface">
      <div className="pr-grid">
        <p className="pr-note" data-r>
          Every post carries the moment it came from. Move the playhead and the sentence you said sits beside the post it became.
        </p>
        <h2 id="live-h" className="pr-h2 pr-axis" data-r>
          <span>Every post cites</span>
          <span>its second.</span>
        </h2>
        <div data-ui style={{ gridColumn: "1 / -1", marginTop: "clamp(40px, 5vw, 72px)" }} data-r="2">
          <ProofDemo />
        </div>
      </div>
    </section>
  );
}
