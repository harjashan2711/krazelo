/** The product's name. Pages, metadata and exports read it from here, so a rename is this one line. */
export const PRODUCT_NAME = "Krazelo";

/**
 * The public address, from NEXT_PUBLIC_SITE_URL (e.g. https://krazelo.com), with no trailing slash.
 * metadataBase, canonical links, the sitemap and robots.txt all read it. Unset or blank, it is the
 * local dev server.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000").replace(/\/+$/, "");

/** How downloaded files begin, e.g. krazelo-week-my-talk.ics. */
export const FILE_PREFIX = PRODUCT_NAME.toLowerCase();

/**
 * The display face for headings: "bricolage" (the logo's typeface) or "erode" (the serif). This one
 * value switches every heading on the site; app/globals.css holds each face's weights and tracking.
 */
export const DISPLAY_FACE: "bricolage" | "erode" = "bricolage";
