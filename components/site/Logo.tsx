import Image from "next/image";
import { PRODUCT_NAME } from "@/lib/site";

// The brand files in public/brand/ are used as they come (see krazelo-brand/README.txt): never
// stretched, recoloured or retyped. Width follows the wordmark's own proportions (viewBox 357.68 x 82.3).
const RATIO = 357.68 / 82.3;

/**
 * The wordmark. `tone` picks the file for the ground it sits on. Keep it at least 72px wide
 * (height 17 and up); below that, use `LogoIcon`.
 */
export function Logo({
  tone = "light",
  height = 26,
  className,
  hidden,
  suppressHydrationWarning,
}: {
  tone?: "light" | "dark";
  height?: number;
  className?: string;
  hidden?: boolean;
  /** For a logo whose `hidden` a script may flip before React hydrates (the landing header). */
  suppressHydrationWarning?: boolean;
}) {
  return (
    <Image
      src={tone === "dark" ? "/brand/krazelo-logo-on-dark.svg" : "/brand/krazelo-logo.svg"}
      alt={PRODUCT_NAME}
      width={Math.round(height * RATIO)}
      height={height}
      className={className}
      hidden={hidden}
      suppressHydrationWarning={suppressHydrationWarning}
      unoptimized
      loading="eager"
    />
  );
}

/** The app icon, for places too small for the wordmark. */
export function LogoIcon({ size = 28, className }: { size?: number; className?: string }) {
  return <Image src="/brand/krazelo-icon.svg" alt={PRODUCT_NAME} width={size} height={size} className={className} unoptimized loading="eager" />;
}
