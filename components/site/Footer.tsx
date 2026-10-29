import Link from "next/link";
import { PRODUCT_NAME } from "@/lib/site";
import { Logo } from "./Logo";

/** Shared by the landing page and the secondary pages (login, share, legal, 404). Photo credits show where the photos do. */
export function Footer({ credits = true }: { credits?: boolean }) {
  return (
    <footer className="s-footer" data-nav-tone="ink">
      <div className="s-wrap">
        <div className="s-footer-cols">
          <div>
            <Link href="/" className="s-brand">
              <Logo tone="dark" height={30} />
            </Link>
            <p style={{ marginTop: 12, maxWidth: "32ch", fontSize: 14, color: "#a9a79f" }}>
              Written from what you said, in your voice, with the receipts attached.
            </p>
          </div>
          <nav aria-label="Product">
            <h2>Product</h2>
            <ul>
              <li>
                <Link href="/studio">Studio</Link>
              </li>
              <li>
                <Link href="/#how">How it works</Link>
              </li>
              <li>
                <Link href="/#pricing">Pricing</Link>
              </li>
              <li>
                <Link href="/#faq">FAQ</Link>
              </li>
            </ul>
          </nav>
          <nav aria-label="Legal">
            <h2>Legal</h2>
            <ul>
              <li>
                <Link href="/privacy">Privacy</Link>
              </li>
              <li>
                <Link href="/terms">Terms</Link>
              </li>
            </ul>
          </nav>
          {credits && (
            <div>
              <h2>Photos</h2>
              {/* One credit per line, so each link gets a full-height touch area. Details: docs/IMAGE_CREDITS.md. */}
              <ul className="s-credits" style={{ gap: 4, fontSize: 13, lineHeight: 1.55, color: "#a9a79f" }}>
                <li>
                  <a className="s-link" href="https://www.pexels.com/photo/young-filmmaker-capturing-outdoors-in-badgam-31943818/">
                    Iqbal farooz
                  </a>{" "}
                  and{" "}
                  <a className="s-link" href="https://www.pexels.com/photo/a-woman-using-a-laptop-7351633/">
                    Vivaan Rupani
                  </a>
                  , on Pexels.
                </li>
              </ul>
            </div>
          )}
        </div>
        <p className="s-mono" style={{ marginTop: 48, color: "#77756d" }}>
          {PRODUCT_NAME.toUpperCase()} IS NOT AFFILIATED WITH YOUTUBE, X OR LINKEDIN.
        </p>
      </div>
    </footer>
  );
}
