/** The product's name. Pages, metadata and exports read it from here, so a rename is this one line. */
export const PRODUCT_NAME = "Krazelo";

/** How downloaded files begin, e.g. krazelo-week-my-talk.ics. */
export const FILE_PREFIX = PRODUCT_NAME.toLowerCase();

/**
 * The display face for headings: "bricolage" (the logo's typeface) or "erode" (the serif). This one
 * value switches every heading on the site; app/globals.css holds each face's weights and tracking.
 */
export const DISPLAY_FACE: "bricolage" | "erode" = "bricolage";
