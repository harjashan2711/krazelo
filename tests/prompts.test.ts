import { describe, expect, it } from "vitest";
import { buildSourceBlock, buildSystemPrompt, groundPrompt, SECTIONS_WITH_TIMING, taskFor, type VoiceSettings } from "@/lib/server/prompts";
import { toPromptTranscript } from "@/lib/transcript";

const voice = (over: Partial<VoiceSettings> = {}): VoiceSettings => ({
  tone: "Direct & High-Signal Editorial",
  audience: "Founders, Builders & Operators",
  voiceSample: "",
  includeEmojis: false,
  avoidWords: [],
  signOff: "",
  ...over,
});

describe("system prompt", () => {
  it("keeps one speaker voice and bans the generic engagement close", () => {
    const p = buildSystemPrompt(voice());
    expect(p).toMatch(/Write as the speaker, in the first person/);
    expect(p).toMatch(/third person/);
    expect(p).toMatch(/Do not close with a generic engagement question/);
  });

  it("tells the model how to write numbers", () => {
    expect(buildSystemPrompt(voice())).toMatch(/\$50,000/);
  });

  it("lists the words the writer avoids, and says nothing when there are none", () => {
    expect(buildSystemPrompt(voice({ avoidWords: ["leverage", "circle back"] }))).toContain(
      "Never use these words or phrases, which the writer avoids: leverage, circle back."
    );
    expect(buildSystemPrompt(voice())).not.toContain("which the writer avoids");
  });

  it("is identical for every section of a request, so the provider can cache it", () => {
    expect(buildSystemPrompt(voice({ avoidWords: ["x"] }))).toBe(buildSystemPrompt(voice({ avoidWords: ["x"] })));
  });
});

describe("section tasks", () => {
  it("asks for a real hook and a longer thread", () => {
    const t = taskFor("thread", true);
    expect(t).toMatch(/7 to 9 posts/);
    expect(t).toMatch(/Post 1 is the hook, under 200 characters/);
    expect(t).toMatch(/Never exceed 250 characters/);
    expect(t).toMatch(/sourceSec/);
  });

  it("asks for a LinkedIn post that skims", () => {
    expect(taskFor("linkedin", true)).toMatch(/No paragraph is longer than 350 characters/);
  });

  it("asks for a newsletter in paragraphs, and adds the sign-off only when there is one", () => {
    expect(taskFor("newsletter", true)).toMatch(/3 or 4 short paragraphs/);
    expect(taskFor("newsletter", true)).not.toMatch(/sign-off/);
    expect(taskFor("newsletter", true, "Until next week, Dana")).toContain('exactly as written: "Until next week, Dana"');
  });

  it("does not ask for timestamps when the source has none", () => {
    expect(taskFor("thread", false)).not.toMatch(/sourceSec/);
  });
});

describe("whose video", () => {
  it("writes as the speaker for the person's own video, which is today's behaviour", () => {
    const p = buildSystemPrompt(voice({ perspective: "own" }));
    expect(p).toMatch(/Write as the speaker, in the first person/);
    expect(buildSystemPrompt(voice())).toBe(p);
  });

  it("writes attributed commentary for someone else's video, and never the speaker's stories as the poster's own", () => {
    const p = buildSystemPrompt(voice({ perspective: "other", speaker: "Julian Treasure" }));
    expect(p).not.toMatch(/Write as the speaker, in the first person/);
    expect(p).toContain("Julian Treasure says…");
    expect(p).toMatch(/Never tell Julian Treasure's own experiences, family, clients, company or results in the first person/);
    expect(p).toMatch(/Do not invent a personal story, result or opinion for the person posting/);
  });

  it("asks the model to name the speaker when the person did not", () => {
    const p = buildSystemPrompt(voice({ perspective: "other" }));
    expect(p).toMatch(/Name the speaker as the title or the transcript introduces them/);
    expect(p).toMatch(/the speaker says/);
  });

  it("keeps the article, newsletter intro and hooks out of the first person for someone else's video", () => {
    expect(taskFor("article", true, "", "own")).toMatch(/in the first person as the speaker/);
    expect(taskFor("article", true, "", "other")).toMatch(/never in the first person as the speaker/);
    expect(taskFor("newsletter", true, "", "own")).toMatch(/personal intro in the writer's own voice/);
    expect(taskFor("newsletter", true, "", "other")).toMatch(/Do not claim a personal story or result/);
  });
});

describe("claims and style rules", () => {
  it("forbids added facts, claims about the reader and miscounted lists in every format", () => {
    const p = buildSystemPrompt(voice());
    expect(p).toMatch(/Add no facts, studies, statistics, named experts/);
    expect(p).toMatch(/only when the speaker cites research for that same point/);
    expect(p).toMatch(/Do not say what the reader is doing/);
    expect(p).toMatch(/list exactly that many/);
  });

  it("asks LinkedIn for one idea and no definition lists, and the newsletter for a specific subject without orders", () => {
    expect(taskFor("linkedin", true)).toMatch(/Do not write a list of definitions/);
    expect(taskFor("linkedin", true)).toMatch(/No paragraph is longer than 350 characters/);
    expect(taskFor("newsletter", true)).toMatch(/never "you must" or "you should"/);
    expect(taskFor("newsletter", true)).toMatch(/names the specific thing the reader gets/);
  });

  it("puts the recovered terms in the source block, ahead of the transcript", () => {
    const block = buildSourceBlock("T", "A", "the word is calm", true, "TERMS\nWrite these exactly as shown: CALM\n\n");
    expect(block.indexOf("TERMS")).toBeLessThan(block.indexOf("TRANSCRIPT"));
    expect(buildSourceBlock("T", "A", "x", true)).not.toContain("TERMS");
  });
});

describe("grounded rewrite", () => {
  it("restricts the rewrite to the passages and the flagged sentences", () => {
    const p = groundPrompt("x", "A. B.", [{ sentence: "A.", detail: "not in the talk" }], ["the speaker said B"], "");
    expect(p).toMatch(/evidence is the transcript passages below, and nothing else/);
    expect(p).toContain('1. "A." (not in the talk)');
    expect(p).toContain("- the speaker said B");
    expect(p).toMatch(/Keep it under 260 characters/);
  });
});

describe("who the posts go out under", () => {
  it("keeps 'published under the speaker's name' for the person's own video", () => {
    expect(buildSystemPrompt(voice({ perspective: "own" }))).toContain("published under the speaker's name");
    expect(buildSystemPrompt(voice())).toContain("published under the speaker's name");
  });

  it("says the opposite, first, for someone else's video", () => {
    const p = buildSystemPrompt(voice({ perspective: "other", speaker: "Julian Treasure" }));
    expect(p).not.toContain("published under the speaker's name");
    // It is in the opening line, before any other rule, because that is the line the model weighs most.
    expect(p.indexOf("not under the speaker's name")).toBeGreaterThan(-1);
    expect(p.indexOf("not under the speaker's name")).toBeLessThan(p.indexOf("GROUNDING"));
    expect(p).toContain("Julian Treasure's talk");
  });

  it("shows what the right sentence looks like", () => {
    const p = buildSystemPrompt(voice({ perspective: "other", speaker: "Julian Treasure" }));
    expect(p).toContain('Write: "Julian Treasure rebuilt the pipeline in a weekend."');
  });

  it("lets a first-person tone speak only for the sharer's own reactions, not the speaker's story", () => {
    const first = buildSystemPrompt(voice({ perspective: "other", tone: "Founder Field Notes (First-Person)" }));
    expect(first).toMatch(/The tone asks for the first person\. Use it only for the sharer's own reactions/);
    expect(buildSystemPrompt(voice({ perspective: "other" }))).not.toMatch(/The tone asks for the first person/);
    // For the person's own video the tone is simply followed.
    expect(buildSystemPrompt(voice({ perspective: "own", tone: "Founder Field Notes (First-Person)" }))).not.toMatch(/The tone asks/);
  });

  it("tells the rewrite how to turn a retold story into commentary", () => {
    expect(groundPrompt("x", "A.", [{ sentence: "A.", detail: "retells the speaker's story" }], [], "")).toMatch(
      /rewrite it as attributed commentary: third person/
    );
  });
});

describe("time markers", () => {
  const segments = [
    { sec: 0, text: "Welcome to the talk." },
    { sec: 25, text: "I started writing the solution in plain English." },
    { sec: 53, text: "Then I tried breaking things on purpose." },
  ];

  it("tells every section that markers are not facts and never go in the text", () => {
    expect(buildSystemPrompt(voice())).toMatch(/Never write seconds, minutes or a timestamp in any post/);
    expect(buildSourceBlock("T", "A", "x", true)).toMatch(/for the sourceSec and startSec fields only/);
  });

  it("shows markers only to the sections that place something in the video", () => {
    expect([...SECTIONS_WITH_TIMING].sort()).toEqual(["clips", "thread", "youtube"]);
    const timed = buildSourceBlock("T", "A", toPromptTranscript(segments, true), true);
    const plain = buildSourceBlock("T", "A", toPromptTranscript(segments, false), false);
    expect(timed).toContain("[25s 0:25]");
    expect(plain).not.toMatch(/\[\d+s/);
    expect(plain).not.toMatch(/\d:\d\d/);
    expect(plain).toContain("I started writing the solution in plain English.");
    expect(plain).toContain("This source has no timestamps.");
  });
});
