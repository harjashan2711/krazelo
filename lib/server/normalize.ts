// Number formatting that must not depend on the model: the same figure is written the same way in
// every post. It runs on generated posts only, never on quotes, which have to stay word for word.

const YEAR_LIKE = /^(?:1[5-9]|20)\d\d$/;

/** Add thousands separators to bare numbers of four or more digits, leaving years alone. */
function groupDigits(text: string): string {
  return text.replace(/(?<![\d,.])\b(\d{4,})\b(?![\d,]|\.\d)/g, (match) =>
    YEAR_LIKE.test(match) ? match : match.replace(/\B(?=(\d{3})+(?!\d))/g, ",")
  );
}

/** "50,000 dollars" becomes "$50,000", and "a 2 billion dollar company" becomes "a $2 billion company". */
function symbolizeMoney(text: string): string {
  return text.replace(
    /(?<![\w$])(\d[\d,]*(?:\.\d+)?)(\s+(?:thousand|million|billion|trillion))?\s+dollars?\b/gi,
    (_, amount: string, scale?: string) => `$${amount}${scale ?? ""}`
  );
}

export function normalizeNumbers(text: string): string {
  return symbolizeMoney(groupDigits(text));
}
