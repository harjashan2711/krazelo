import { describe, expect, it } from "vitest";
import { buildSystemPrompt, taskFor, type VoiceSettings } from "@/lib/server/prompts";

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
