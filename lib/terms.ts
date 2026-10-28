// Acronyms and spelled-out terms. Captions often lowercase a term the speaker spells out ("hail" for
// HAIL), and a prompt cannot restore what the transcript no longer has. This reads the transcript for
// the explicit patterns and gives back the exact spelling to use.

/** Lowercase word to the spelling it must have. */
export type Glossary = Record<string, string>;

// "The H, honesty", "The A is authenticity", "The L stands for love": the letters a speaker walks through.
const LETTER = /\b[Tt]he ([A-Z])(?:,| is| stands for)\s+[A-Za-z]/g;
// "The word is "hail"", "these things spell a word. The word is hail".
const SPELLED = /\b(?:the word is|spells?(?: out)?)\s+(?:the word\s+)?["“']?([A-Za-z]{2,8})\b/gi;
// Short all-capital words are kept as written in the transcript, apart from ones that are just shouted.
const CAPS_TOKEN = /\b[A-Z]{2,6}\b/g;
// Ordinary words that show up in capitals when someone shouts or a line starts a caption. Restoring
// these would turn every "it" and "us" in a post into capitals.
const NOT_ACRONYMS = new Set(
  (
    "OK AM PM IT US AS IS OR BE AT ME WE SO HE NO IF IN ON TO OF BY DO GO MY UP AN AND THE FOR BUT NOT " +
    "ALL ANY ARE CAN HAD HAS HER HIM HIS HOW ITS MAY NEW NOW OLD ONE OUR OUT SEE SHE TWO WAS WAY WHO WHY YES YET YOU"
  ).split(" ")
);

/** Share of the words that are written in capitals. A transcript in all capitals has no acronyms to find. */
function shoutedShare(text: string): number {
  const words = text.match(/\b[A-Za-z]{2,}\b/g) ?? [];
  if (words.length === 0) return 0;
  return words.filter((w) => w === w.toUpperCase()).length / words.length;
}

export function recoverTerms(transcript: string): Glossary {
  const glossary: Glossary = {};

  // A word whose letters the speaker then walks through, in order.
  const letters = [...transcript.matchAll(LETTER)].map((m) => m[1]).join("");
  for (const m of transcript.matchAll(SPELLED)) {
    const word = m[1].toUpperCase();
    if (word.length >= 3 && letters.includes(word)) glossary[word.toLowerCase()] = word;
  }

  // Terms that are already in capitals somewhere in the transcript.
  if (shoutedShare(transcript) < 0.3) {
    for (const token of transcript.match(CAPS_TOKEN) ?? []) {
      if (!NOT_ACRONYMS.has(token)) glossary[token.toLowerCase()] ??= token;
    }
  }
  return glossary;
}

/** Put the exact spelling back wherever the word appears as a whole word. */
export function applyTerms(text: string, glossary: Glossary): string {
  let out = text;
  for (const [lower, exact] of Object.entries(glossary)) {
    out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${lower}(?![\\p{L}\\p{N}])`, "giu"), exact);
  }
  return out;
}

/** The line added to the source block so the writer spells these terms the same way everywhere. */
export function termsBlock(glossary: Glossary): string {
  const terms = Object.values(glossary);
  return terms.length ? `TERMS\nWrite these exactly as shown: ${terms.join(", ")}\n\n` : "";
}
