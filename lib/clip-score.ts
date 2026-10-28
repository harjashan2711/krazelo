// What makes a clip a poor choice. Intros and transitions ("I'm going to show you…") are the usual
// pick of a model asked for "strong moments", and they make a clip nobody wants to watch.

/** Openers of a line that announces what is coming instead of saying something. */
const SETUP_OPENER =
  /^\s*(?:(?:so|and|but|now|okay|ok|well|alright|right)[,.]?\s+)?(?:i(?:'m| am| will|'ll)\s+(?:going to|gonna|about to|here to)|i(?:'d| would) like to|let(?:'s| us| me)\b|today[,]? (?:i|we)\b|in this (?:video|talk|lecture|episode)|welcome\b|thank(?:s| you)\b|(?:first|next|finally|lastly)[,.]\s|we(?:'re| are| will|'ll)\s+(?:going to|gonna)|what i(?:'d| would) like|here(?:'s| is| are) (?:what|how|the)\b|over the next|before we (?:start|begin|get))/i;

/** A quote that begins on an unexplained reference, so it will not stand alone. */
const DANGLING_OPENER = /^\s*(?:this|that|these|those|it|they|he|she)\b(?!\s+(?:is|was) (?:a|an|the) \w+ (?:of|that|who))/i;

export const isSetupLine = (quote: string) => SETUP_OPENER.test(quote);
export const startsMidThought = (quote: string) => DANGLING_OPENER.test(quote);
