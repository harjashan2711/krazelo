import Link from "next/link";

/** Uncovered under the page as the close slides away. Credits for the found pictures sit here. */
export function Footer() {
  return (
    <footer className="pr-footer">
      <div className="pr-footer-cols">
        <ul>
          <li>ScriptMatrix</li>
          <li>One video, a week of posts.</li>
        </ul>
        <ul>
          <li>Product</li>
          <li>
            <Link href="/studio" className="pr-link">
              Studio
            </Link>
          </li>
          <li>
            <Link href="/#how" className="pr-link">
              How it works
            </Link>
          </li>
          <li>
            <Link href="/#pricing" className="pr-link">
              Pricing
            </Link>
          </li>
          <li>
            <Link href="/#faq" className="pr-link">
              FAQ
            </Link>
          </li>
        </ul>
        <ul>
          <li>Legal</li>
          <li>
            <Link href="/privacy" className="pr-link">
              Privacy
            </Link>
          </li>
          <li>
            <Link href="/terms" className="pr-link">
              Terms
            </Link>
          </li>
        </ul>
        <ul className="pr-credit">
          <li>Pictures</li>
          <li>
            Court reporter photographs, National Photo Company Collection, 1925, and a 1965 stenotype advertisement: public domain, via Wikimedia
            Commons.
          </li>
          <li>
            Typewriter clip by Erik Pålsson,{" "}
            <a className="pr-link" href="https://creativecommons.org/licenses/by/3.0">
              CC BY 3.0
            </a>
            , via Wikimedia Commons.
          </li>
          <li>
            Revox B77 tape recorder by touhotus,{" "}
            <a className="pr-link" href="https://creativecommons.org/licenses/by/2.0">
              CC BY 2.0
            </a>
            , via Wikimedia Commons.
          </li>
        </ul>
      </div>

      <div />

      <div>
        <svg className="pr-wordmark" viewBox="0 0 1000 150" role="img" aria-label="ScriptMatrix">
          <text
            x="0"
            y="128"
            fontSize="168"
            fontWeight="500"
            textLength="1000"
            lengthAdjust="spacingAndGlyphs"
            fill="currentColor"
            style={{ letterSpacing: "-0.04em" }}
          >
            ScriptMatrix
          </text>
        </svg>
        <p className="pr-legal">ScriptMatrix is not affiliated with YouTube, X or LinkedIn.</p>
      </div>
    </footer>
  );
}
