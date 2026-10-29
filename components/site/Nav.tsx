import { Menu } from "lucide-react";
import Link from "next/link";
import { Logo } from "./Logo";

const LINKS = [
  { href: "/#how", label: "How it works" },
  { href: "/#proof", label: "Proof" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/#faq", label: "FAQ" },
];

type Tone = "light" | "forest" | "ink";

/**
 * Transparent over the top of the page; parchment with a hairline once it scrolls. Over a dark
 * section (marked `data-nav-tone`) it takes that section's colour, with light text.
 *
 * `initialTone` is what sits under the header before any script runs, so the first paint is right.
 * After that, `navScript` (lib/nav-script.ts, inline in the root layout) keeps `data-scrolled`,
 * `data-tone` and the logos current without waiting for React, so those attributes may differ from
 * what was rendered: hence `suppressHydrationWarning`.
 */
export function Nav({ initialTone = "light" }: { initialTone?: Tone }) {
  const dark = initialTone !== "light";
  return (
    <header className="s-nav" data-scrolled="false" data-tone={initialTone} suppressHydrationWarning>
      <div className="s-wrap s-nav-row">
        {/* Both files stay loaded so a swap never flashes, but the `hidden` attribute (not a class in a
            stylesheet that could arrive late or stale) decides which one shows: always exactly one. */}
        <Link href="/" className="s-brand">
          <Logo hidden={dark} suppressHydrationWarning />
          <Logo tone="dark" hidden={!dark} suppressHydrationWarning />
        </Link>
        <nav aria-label="Main" className="s-nav-links">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href}>
              {l.label}
            </Link>
          ))}
        </nav>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <Link href="/login" className="s-btn s-btn-ghost s-nav-signin">
            Sign in
          </Link>
          <Link href="/studio" className="s-btn s-btn-ink">
            Open studio
          </Link>
          <details className="s-menu">
            <summary className="s-btn s-btn-ghost" aria-label="Menu">
              <Menu size={18} aria-hidden="true" />
            </summary>
            <div className="s-menu-panel">
              {LINKS.map((l) => (
                <Link key={l.href} href={l.href}>
                  {l.label}
                </Link>
              ))}
              <Link href="/login">Sign in</Link>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
