import Link from "next/link";
import { cn } from "@/lib/utils";

/** Five density bars with one cobalt pin: the Source Strip in miniature. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("size-6", className)}>
      <rect x="1.5" y="12" width="3" height="8" rx="1.5" fill="currentColor" opacity="0.55" />
      <rect x="6.5" y="7" width="3" height="13" rx="1.5" fill="currentColor" opacity="0.8" />
      <rect x="11.5" y="3" width="3" height="17" rx="1.5" className="fill-accent" />
      <rect x="16.5" y="9" width="3" height="11" rx="1.5" fill="currentColor" opacity="0.8" />
      <rect x="21" y="13" width="2" height="7" rx="1" fill="currentColor" opacity="0.5" />
    </svg>
  );
}

export function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link
      href={href}
      aria-label="ScriptMatrix home"
      className={cn("inline-flex items-center gap-2 rounded-[var(--radius-control)]", className)}
    >
      <LogoMark />
      <span
        className="text-[1.15rem] font-bold tracking-tight"
        style={{ fontFamily: "var(--font-display)", fontVariationSettings: "'opsz' 24, 'wdth' 100" }}
      >
        ScriptMatrix
      </span>
    </Link>
  );
}
