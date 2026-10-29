import { ArrowRight } from "lucide-react";
import Link from "next/link";

export function CloseBand() {
  return (
    <section aria-labelledby="close-h" className="s-forest s-section s-close" data-nav-tone="forest">
      <div className="s-wrap">
        <span className="s-kicker" data-reveal>
          Free to start
        </span>
        <h2 id="close-h" className="s-display" style={{ marginTop: 20 }} data-reveal>
          Say it once. <em>Post it all week.</em>
        </h2>
        <p className="s-lead" style={{ margin: "24px auto 0", maxWidth: "46ch" }} data-reveal="2">
          Paste one link and watch the first post appear in a few seconds.
        </p>
        <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap", marginTop: 32 }} data-reveal="3">
          <Link href="/studio" className="s-btn s-btn-lime" style={{ minHeight: 52, paddingInline: 24 }}>
            Open the studio <ArrowRight size={16} className="s-arrow" aria-hidden="true" />
          </Link>
          <Link href="/#proof" className="s-btn" style={{ minHeight: 52, color: "#eef0e8", border: "1px solid rgb(255 255 255 / 0.2)" }}>
            See the sample
          </Link>
        </div>
      </div>
    </section>
  );
}
