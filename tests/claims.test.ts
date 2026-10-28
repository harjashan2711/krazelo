import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkClaims, indexCorpus, splitSentences } from "@/lib/claims";
import { checkAcrossFormats, checkListCounts, countListItems, statedCounts } from "@/lib/consistency";
import { findPovLeaks, resolvePerspective, sameName } from "@/lib/perspective";
import { applyTerms, recoverTerms } from "@/lib/terms";
import { plainText, parsePastedTranscript } from "@/lib/transcript";

const dir = "evals/fixtures/voice-talk";
const raw = readFileSync(`${dir}/transcript.txt`, "utf8");
const corpus = plainText(parsePastedTranscript(raw).segments);
const index = indexCorpus(corpus, "Speak so they stay");
const flagged = (text: string) => checkClaims(text, corpus, { index });

describe("recoverTerms", () => {
  it("restores a word the speaker spells out, which the captions lowercased", () => {
    const glossary = recoverTerms(corpus);
    expect(glossary.calm).toBe("CALM");
    expect(applyTerms("The word is calm. Calmly, calm wins.", glossary)).toBe("The word is CALM. Calmly, CALM wins.");
  });

  it("keeps acronyms that are already capitalised in the transcript", () => {
    expect(recoverTerms("We shipped the API and the CEO liked it. It is fine.")).toEqual({ api: "API", ceo: "CEO" });
  });

  it("does not turn ordinary words into capitals", () => {
    expect(recoverTerms("IT IS US AS WE SAY")).toEqual({});
    expect(recoverTerms("THE WHOLE TRANSCRIPT IS SHOUTED IN CAPITALS BY ONE CAPTION TOOL")).toEqual({});
  });

  it("finds nothing when no pattern is present", () => {
    expect(recoverTerms("A plain sentence about voices and warm-ups.")).toEqual({});
  });
});

describe("checkClaims", () => {
  it("flags research attached to a point the speaker made no research claim about", () => {
    const [flag] = flagged("Research shows we trust people with lower voices when we first meet them.");
    expect(flag?.reason).toBe("authority");
    expect(flag?.detail).toMatch(/different point/);
  });

  it("flags research with no source at all", () => {
    const [flag] = checkClaims("Studies show that cats prefer warm laps and quiet rooms.", "A talk about warm-ups and humming at red lights.");
    expect(flag?.reason).toBe("authority");
    expect(flag?.detail).toMatch(/did not cite/);
  });

  it("accepts research the speaker really did cite for that point", () => {
    expect(flagged("Research shows listeners remember more when the speaker pauses between ideas.")).toEqual([]);
  });

  it("flags numbers the talk never gave and accepts those it did", () => {
    expect(flagged("A pause lifts recall by 40%.")[0]?.reason).toBe("number");
    expect(flagged("She spoke to four hundred people and hummed for two minutes.")).toEqual([]);
    expect(flagged("Seven slips lose the room.")).toEqual([]);
  });

  it("flags a name the talk never mentions", () => {
    expect(flagged("A study from Harvard changed how she warms up.")[0]?.reason).toMatch(/unseen-name|authority/);
    expect(flagged("Her father hummed at red lights.")).toEqual([]);
  });

  it("flags claims about the reader's state and sweeping generalisations", () => {
    expect(flagged("You are probably speaking from your throat right now.")[0]?.reason).toBe("reader");
    expect(flagged("Our brains instinctively tune out voices that skip the warm-up.")[0]?.reason).toMatch(/generalisation|low-support/);
  });

  it("leaves faithful paraphrase alone", () => {
    for (const s of [
      "Her father drove a night bus for thirty years and hummed at red lights.",
      "The seven slips: gossip, judging, negativity, complaining, excuses, embellishment and dogmatism.",
      "A fast, low voice still loses the room, she says.",
      "Pause for two seconds between ideas.",
    ]) {
      expect(flagged(s), s).toEqual([]);
    }
  });

  it("splits a post into sentences and ignores list markers and the subject label", () => {
    expect(splitSentences("Subject: Seven slips, and the fix\n\n- Hum before every talk\n1. Pause for two seconds")).toEqual([
      "Seven slips, and the fix",
      "Hum before every talk",
      "Pause for two seconds",
    ]);
  });
});

describe("list counts", () => {
  const six = "Here are the seven slips:\n\n1. Gossip\n2. Judging\n3. Negativity\n4. Complaining\n5. Excuses\n6. Embellishment";

  it("finds a promised count and counts the list", () => {
    expect(statedCounts("The seven deadly sins of speaking.")).toEqual([
      { count: 7, noun: "sin", sentence: "The seven deadly sins of speaking." },
    ]);
    expect(countListItems(six)).toBe(6);
  });

  it("flags a count that the list does not match", () => {
    const [flag] = checkListCounts(six, "linkedin");
    expect(flag.detail).toBe("Says seven slips, lists six.");
    expect(flag.kind).toBe("consistency");
  });

  it("accepts a matching list, a prose list and units", () => {
    expect(checkListCounts(`${six}\n7. Dogmatism`, "linkedin")).toEqual([]);
    expect(checkListCounts("Seven slips: gossip, judging, negativity.", "linkedin")).toEqual([]);
    expect(statedCounts("It takes ten minutes and five seconds.")).toEqual([]);
  });

  it("flags the same thing counted differently across formats", () => {
    const flags = checkAcrossFormats(
      [
        { section: "linkedin", text: "The six slips that lose a room." },
        { section: "newsletter", text: "The seven slips that lose a room." },
      ],
      "Here are the seven slips."
    );
    expect(flags).toHaveLength(1);
    expect(flags[0].section).toBe("linkedin");
    expect(flags[0].detail).toBe("Says six, but the talk says seven.");
  });

  it("does not flag different things that share a number", () => {
    expect(
      checkAcrossFormats(
        [
          { section: "linkedin", text: "Six exercises." },
          { section: "newsletter", text: "Seven slips." },
        ],
        "Six exercises and seven slips."
      )
    ).toEqual([]);
  });
});

describe("perspective", () => {
  const base = { channel: "TED", displayName: "Your Name", brandChannel: "", history: [] };

  it("is someone else's unless there is a reason to think it is the person's own", () => {
    expect(resolvePerspective(base)).toEqual({ perspective: "other", reason: "default" });
  });

  it("is the person's own when the channel is in the brand kit", () => {
    expect(resolvePerspective({ ...base, channel: "Dana Okafor Talks", brandChannel: "Dana Okafor" })).toEqual({
      perspective: "own",
      reason: "brand",
    });
    expect(resolvePerspective({ ...base, channel: "Dana Okafor", displayName: "Dana Okafor" }).perspective).toBe("own");
  });

  it("remembers a choice the person made for a channel, but not one that was worked out", () => {
    const history = [{ videoAuthor: "TED", perspective: "own" as const, perspectiveSource: "user" as const }];
    expect(resolvePerspective({ ...base, history })).toEqual({ perspective: "own", reason: "remembered" });
    expect(resolvePerspective({ ...base, history: [{ ...history[0], perspectiveSource: "auto" }] }).perspective).toBe("other");
  });

  it("treats a pasted transcript as someone else's too, until the person says otherwise", () => {
    expect(resolvePerspective({ ...base, channel: "" })).toEqual({ perspective: "other", reason: "default" });
    expect(resolvePerspective({ ...base, channel: "Direct source" })).toEqual({ perspective: "other", reason: "default" });
  });

  it("remembers the person's choice for pasted work, which is filed under one name", () => {
    const history = [{ videoAuthor: "Direct source", perspective: "own" as const, perspectiveSource: "user" as const }];
    expect(resolvePerspective({ ...base, channel: "Direct source", history })).toEqual({ perspective: "own", reason: "remembered" });
  });

  it("matches names loosely but not short ones", () => {
    expect(sameName("Dana Okafor", "dana okafor talks")).toBe(true);
    expect(sameName("TED", "TEDx Talks")).toBe(false);
  });
});

describe("findPovLeaks", () => {
  it("finds the speaker's story told as the poster's own", () => {
    const leaks = findPovLeaks(
      "My father drove a night bus for thirty years. Worth ten minutes of your time. I rode with him every Friday when I was nine.",
      corpus
    );
    expect(leaks).toHaveLength(2);
  });

  it("leaves attributed commentary, a framing line and quoted words alone", () => {
    expect(findPovLeaks("Her father drove a night bus for thirty years, Dana says.", corpus)).toEqual([]);
    expect(findPovLeaks("This is advice I would take.", corpus)).toEqual([]);
    expect(findPovLeaks('Dana says: "My father drove a night bus for thirty years."', corpus)).toEqual([]);
  });
});

describe("flags in someone else's video", () => {
  const ctxFor = (perspective: "own" | "other") => ({
    voice: { tone: "t", audience: "a", voiceSample: "", includeEmojis: false, avoidWords: [], signOff: "", perspective, speaker: "Dana Okafor" },
    corpus,
    index,
  });

  it("flags a retelling of the speaker's story as the poster's own, and offers no second flag for the same line", async () => {
    const { claimFlags } = await import("@/lib/server/generate");
    const flags = claimFlags("thread", [{ text: "My father drove a night bus for thirty years and hummed at red lights." }], ctxFor("other"));
    expect(flags).toHaveLength(1);
    expect(flags[0]).toMatchObject({ reason: "speaker-story", severity: "high", index: 0 });
    expect(flags[0].detail).toContain("Dana Okafor's story");
  });

  it("does not flag the same words in the person's own video", async () => {
    const { claimFlags } = await import("@/lib/server/generate");
    expect(claimFlags("thread", [{ text: "My father drove a night bus for thirty years and hummed at red lights." }], ctxFor("own"))).toEqual([]);
  });
});

describe("time markers in a post", () => {
  it("calls 'At 25 seconds' a time marker, not an invented number", () => {
    const [flag] = checkClaims("He stopped, at 25 seconds, to rewrite the solution in plain English.", corpus, { index });
    expect(flag).toMatchObject({ reason: "timestamp", severity: "high" });
    expect(flag.detail).toContain("at 25 seconds");
  });

  it("still flags a real invented number", () => {
    expect(checkClaims("A pause lifts recall by 40%.", corpus, { index })[0]?.reason).toBe("number");
  });
});

describe("false alarms found in a live run", () => {
  it("does not take the letter I of an acronym, or a quoted phrase, for the poster speaking", () => {
    const talk = 'It can start a war or say "I love you." The H is honesty. The I is integrity, being your word, and being somebody people can trust.';
    expect(findPovLeaks("I is integrity, being your word so people can trust you.", talk)).toEqual([]);
    expect(findPovLeaks("The human voice can start a war or say I love you.", talk)).toEqual([]);
  });

  it("still catches a real first-person retelling next to those", () => {
    const talk = "I started writing the solution in plain English, and then I tried breaking things on purpose.";
    expect(findPovLeaks("I started writing the solution in plain English and I tried breaking things.", talk)).toHaveLength(1);
  });

  it("does not take the capitals of a subject line for names", () => {
    expect(checkClaims("The 7 Deadly Sins and Blueprint of Voice", corpus, { index }).filter((f) => f.reason === "unseen-name")).toEqual([]);
    expect(checkClaims("A study from Harvard changed how she warms up.", corpus, { index })[0]?.reason).toMatch(/unseen-name|authority/);
  });
});

describe("attribution is not a cited source", () => {
  it("accepts 'according to the speaker' and the speaker's name", () => {
    expect(checkClaims("Measure matters more than people think, according to the speaker.", corpus, { index })).toEqual([]);
    expect(checkClaims("A fast, low voice still loses the room, according to Dana Okafor.", corpus, { index, speaker: "Dana Okafor" })).toEqual([]);
  });

  it("still flags 'according to' a source nobody cited", () => {
    expect(checkClaims("Voices carry further, according to a Stanford report on vocal fatigue.", corpus, { index })[0]?.reason).toBe("authority");
  });
});

describe("acronym letters are not the poster speaking", () => {
  const talk = "The word is hail. The H is honesty. The A is authenticity. The I is integrity. The L is love. I tried it every morning.";
  it("ignores spaced letters and lists of letters", () => {
    expect(findPovLeaks("Replace the seven deadly sins with H A I L.", talk)).toEqual([]);
    expect(findPovLeaks("Which of the H, A, I, or L pillars is hardest to keep?", talk)).toEqual([]);
  });
});

describe("lists written as sentences", () => {
  // A real LinkedIn post from a live run: seven sins as "First… Second…" sentences, then a separate list of four.
  const post = [
    "If people stop listening when you talk, check your daily conversation habits. The speaker outlines seven deadly sins of speaking that ruin how our words are received.",
    "First is gossip, speaking ill of someone not present. Second is judging, which makes listeners feel found wanting.",
    "Third is negativity, like complaining, which creates viral misery. Fourth is excuses, where people use a blamethrower to avoid responsibility.",
    "Fifth is embroidery and exaggeration. Sixth is outright lying. Seventh is dogmatism, conflating personal opinions with hard facts.",
    "To make speech powerful instead, the speaker points to four foundations that spell HAIL: honesty, authenticity, integrity, and love.",
  ].join("\n\n");

  it("counts First…Seventh in running sentences as seven, and checks only the count above the list", () => {
    expect(countListItems(post)).toBe(7);
    expect(checkListCounts(post, "linkedin")).toEqual([]);
  });

  it("still catches a skipped item in such a list", () => {
    const missing = post.replace(" Sixth is outright lying.", "");
    expect(countListItems(missing)).toBe(6);
    const [flag] = checkListCounts(missing, "linkedin");
    expect(flag.detail).toBe("Says seven sins, lists six.");
  });

  it("does not compare a list with a count that comes after it", () => {
    const text = "First is gossip. Second is judging. Third is complaining.\n\nThe speaker then gives seven things to try instead.";
    expect(checkListCounts(text, "linkedin")).toEqual([]);
  });

  it("needs the list to start at First", () => {
    expect(countListItems("Second is judging. Third is complaining.")).toBe(0);
  });
});
