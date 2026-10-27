// The brand kit: small settings that follow the person into every post. Shared by the browser (to
// flag words in the editor) and the server (to steer the prompt), so both read the list the same way.

export const MAX_AVOID_WORDS = 20;
export const MAX_AVOID_LENGTH = 40;
export const MAX_AVOID_FIELD = 400;
export const MAX_SIGN_OFF = 120;

/** "leverage, synergy\nholistic" becomes ["leverage", "synergy", "holistic"]. */
export function parseAvoidWords(raw: string | undefined): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const words: string[] = [];
  for (const part of raw.split(/[,\n;]+/)) {
    const word = part.trim().slice(0, MAX_AVOID_LENGTH);
    const key = word.toLowerCase();
    if (!word || seen.has(key)) continue;
    seen.add(key);
    words.push(word);
    if (words.length >= MAX_AVOID_WORDS) break;
  }
  return words;
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Which of the avoided words (or phrases) a text actually uses, matched as whole words. */
export function findAvoided(text: string, words: string[]): string[] {
  if (!text || words.length === 0) return [];
  return words.filter((w) => new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegex(w)}(?![\\p{L}\\p{N}])`, "iu").test(text));
}

/** A handle as people type it: no @, no spaces, 15 characters at most. */
export const cleanHandle = (raw: string) => raw.replace(/^@+/, "").replace(/[^A-Za-z0-9_]/g, "").slice(0, 15);
