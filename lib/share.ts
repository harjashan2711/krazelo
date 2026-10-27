// Links that open a platform's own composer with the text filled in. Nothing is posted until the
// user presses the platform's button, and no account is connected.

export const X_COMPOSER = "https://x.com/intent/post";
export const LINKEDIN_COMPOSER = "https://www.linkedin.com/feed/";
/** Browsers and LinkedIn start refusing very long URLs; past this the text is copied instead. */
export const MAX_SHARE_URL = 6000;

export const xComposerUrl = (text: string) => `${X_COMPOSER}?text=${encodeURIComponent(text)}`;

export const linkedInComposerUrl = (text: string) =>
  `${LINKEDIN_COMPOSER}?shareActive=true&text=${encodeURIComponent(text)}`;

/** The first post of a thread is what X's composer can take; the rest is replied under it. */
export function firstThreadPost(text: string): string {
  return text.split(/\n{2,}/)[0]?.trim() ?? "";
}

function open(url: string) {
  window.open(url, "_blank", "noopener,noreferrer");
}

/** Open X's composer with this text. Returns false when the text is too long for a link. */
export function shareToX(text: string): boolean {
  const url = xComposerUrl(text);
  if (url.length > MAX_SHARE_URL) return false;
  open(url);
  return true;
}

/**
 * Open LinkedIn's composer. The text is also put on the clipboard first, because LinkedIn does not
 * promise to keep pre-filled text, and long posts do not fit in a link at all.
 */
export async function shareToLinkedIn(text: string): Promise<{ copied: boolean; prefilled: boolean }> {
  let copied = false;
  try {
    await navigator.clipboard.writeText(text);
    copied = true;
  } catch {
    copied = false;
  }
  const url = linkedInComposerUrl(text);
  const prefilled = url.length <= MAX_SHARE_URL;
  open(prefilled ? url : `${LINKEDIN_COMPOSER}?shareActive=true`);
  return { copied, prefilled };
}
