import Link from "next/link";
import { Logo, LogoIcon } from "@/components/site/Logo";

/**
 * The studio bar's brand block. The logo sits straight on the bar: the ink wordmark on the light
 * bar and the reversed one on the dark bar, each from the brand files as they come. On narrow phones
 * the bar has no room for the wordmark at its 72px minimum alongside the controls, so the app icon
 * stands in. The dark theme is set by data-theme on <html>; anything else is the light default.
 */
export function Wordmark({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex shrink-0 items-center px-4 sm:px-5">
      <Logo tone="light" height={22} className="max-[420px]:hidden [:root[data-theme=dark]_&]:hidden" />
      <Logo tone="dark" height={22} className="hidden [:root[data-theme=dark]_&]:block max-[420px]:!hidden" />
      <LogoIcon size={30} className="hidden max-[420px]:block" />
    </Link>
  );
}
