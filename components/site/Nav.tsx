"use client";

import { Menu } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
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
 */
export function Nav({ initialTone = "light" }: { initialTone?: Tone }) {
  const ref = useRef<HTMLElement>(null);
  const [tone, setTone] = useState<Tone>(initialTone);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      el.setAttribute("data-scrolled", String(window.scrollY > 8));
      const middle = el.offsetHeight / 2;
      const under = [...document.querySelectorAll<HTMLElement>("[data-nav-tone]")].find((s) => {
        const r = s.getBoundingClientRect();
        return r.top <= middle && r.bottom > middle;
      });
      setTone((under?.dataset.navTone as Tone | undefined) ?? "light");
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  const dark = tone !== "light";
  return (
    <header ref={ref} className="s-nav" data-scrolled="false" data-tone={tone}>
      <div className="s-wrap s-nav-row">
        {/* Both files stay loaded so a swap never flashes, but the `hidden` attribute (not a class in a
            stylesheet that could arrive late or stale) decides which one shows: always exactly one. */}
        <Link href="/" className="s-brand">
          <Logo hidden={dark} />
          <Logo tone="dark" hidden={!dark} />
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
