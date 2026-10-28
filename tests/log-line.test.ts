import { describe, expect, it } from "vitest";
import { providerOf, reasonFor, sectionLine, statusOf } from "@/lib/server/log-line";

describe("sectionLine", () => {
  it("says which provider and model wrote a section that went to plan", () => {
    expect(
      sectionLine({ section: "thread", ms: 5371, attempts: [{ order: 0, model: "groq:openai/gpt-oss-120b", outcome: "ok", ms: 5300 }] })
    ).toBe("[ScriptMatrix] section=thread provider=groq model=openai/gpt-oss-120b outcome=ok ms=5371");
  });

  it("names the first choice, the reason and the whole path when another model wrote it", () => {
    const line = sectionLine({
      section: "linkedin",
      ms: 9637,
      attempts: [
        { order: 0, model: "groq:openai/gpt-oss-120b", outcome: "failed", reason: "other", status: 400, ms: 7400 },
        { order: 1, model: "gemini-3.8-flash", outcome: "ok", ms: 2200 },
      ],
    });
    expect(line).toBe(
      "[ScriptMatrix] section=linkedin provider=gemini model=gemini-3.8-flash outcome=fallback from=groq/openai/gpt-oss-120b reason=other path=groq/openai/gpt-oss-120b:other/400>gemini/gemini-3.8-flash:ok ms=9637"
    );
  });

  it("reads attempts in the order they started, not the order they finished", () => {
    // The backup is cancelled the moment the first choice produces text, so it is recorded first.
    // The first choice wrote this section, and the line must not call it a fallback.
    const line = sectionLine({
      section: "newsletter",
      ms: 6235,
      attempts: [
        { order: 1, model: "gemini-3.8-flash", outcome: "cancelled", ms: 200 },
        { order: 0, model: "groq:openai/gpt-oss-120b", outcome: "ok", ms: 6200 },
      ],
    });
    expect(line).toContain("outcome=ok");
    expect(line).toContain("provider=groq");
    expect(line).not.toContain("fallback");
    expect(line).toContain("path=groq/openai/gpt-oss-120b:ok>gemini/gemini-3.8-flash:lost");
  });

  it("calls a first choice that lost the race too slow", () => {
    const line = sectionLine({
      section: "newsletter",
      ms: 7000,
      attempts: [
        { order: 0, model: "gemini-3.8-flash", outcome: "cancelled", ms: 6500 },
        { order: 1, model: "gemini-3.5-flash-lite", outcome: "ok", ms: 900 },
      ],
    });
    expect(line).toContain("outcome=fallback");
    expect(line).toContain("reason=too-slow");
  });

  it("shows every step when a section fell through the whole chain", () => {
    const line = sectionLine({
      section: "thread",
      ms: 8039,
      attempts: [
        { order: 0, model: "groq:openai/gpt-oss-120b", outcome: "failed", reason: "burst", status: 429, ms: 1000 },
        { order: 1, model: "gemini-3.8-flash", outcome: "failed", reason: "overloaded", status: 503, ms: 900 },
        { order: 2, model: "gemini-3.5-flash-lite", outcome: "ok", ms: 3000 },
      ],
    });
    expect(line).toContain("reason=burst");
    expect(line).toContain("path=groq/openai/gpt-oss-120b:burst/429>gemini/gemini-3.8-flash:overloaded/503>gemini/gemini-3.5-flash-lite:ok");
  });

  it("reports a section that failed everywhere", () => {
    const line = sectionLine({
      section: "hooks",
      ms: 3000,
      attempts: [
        { order: 0, model: "gemini-3.5-flash-lite", outcome: "failed", reason: "overloaded", status: 503, ms: 1000 },
        { order: 1, model: "gemini-3.8-flash", outcome: "failed", reason: "overloaded", status: 503, ms: 900 },
      ],
    });
    expect(line).toBe(
      "[ScriptMatrix] section=hooks outcome=failed reason=overloaded path=gemini/gemini-3.5-flash-lite:overloaded/503>gemini/gemini-3.8-flash:overloaded/503 ms=3000"
    );
  });

  it("never carries the text of an error, a key or a prompt", () => {
    const secret = "gsk_THISISAFAKEKEYVALUE1234567890";
    const err = Object.assign(new Error(`Incorrect API key provided: ${secret}. Transcript: my private words`), { statusCode: 401 });
    const reason = reasonFor(err.message, false);
    const line = sectionLine({
      section: "thread",
      ms: 10,
      attempts: [{ order: 0, model: "groq:openai/gpt-oss-120b", outcome: "failed", reason, status: statusOf(err), ms: 10 }],
    });
    expect(line).not.toContain(secret);
    expect(line).not.toContain("private words");
    expect(line).not.toMatch(/api key/i);
    expect(line).toContain("reason=key");
    expect(line).toContain("/401");
  });

  it("strips anything odd from a model id", () => {
    const line = sectionLine({ section: "thread", ms: 1, attempts: [{ order: 0, model: "groq:bad model\nkey=abc", outcome: "ok", ms: 1 }] });
    expect(line).not.toContain("\n");
    expect(line).not.toContain(" key=");
  });
});

describe("helpers", () => {
  it("tells the providers apart and reads only the status from an error", () => {
    expect(providerOf("groq:x")).toBe("groq");
    expect(providerOf("gemini-3.8-flash")).toBe("gemini");
    expect(statusOf({ statusCode: 503, message: "high demand" })).toBe(503);
    expect(statusOf(new Error("plain"))).toBeUndefined();
    expect(reasonFor("whatever", true)).toBe("too-slow");
  });
});

describe("retries and rate-limit numbers in the line", () => {
  it("calls the same model writing it on a second try a retry, not a fallback", () => {
    const line = sectionLine({
      section: "linkedin",
      ms: 9000,
      attempts: [
        { order: 0, model: "groq:openai/gpt-oss-120b", outcome: "failed", reason: "invalid-output", status: 400, ms: 6000 },
        { order: 1, model: "groq:openai/gpt-oss-120b", outcome: "ok", tokens: { in: 3600, out: 1200 }, ms: 3000 },
      ],
    });
    expect(line).toContain("outcome=retried");
    expect(line).toContain("reason=invalid-output");
    expect(line).toContain("tokens=3600/1200");
    expect(line).toContain("path=groq/openai/gpt-oss-120b:invalid-output/400>groq/openai/gpt-oss-120b:ok");
    expect(line).not.toContain("fallback");
  });

  it("shows which limit a 429 hit, in numbers", () => {
    const line = sectionLine({
      section: "thread",
      ms: 1000,
      attempts: [
        { order: 0, model: "groq:m", outcome: "failed", reason: "burst", status: 429, info: "limit=tpm,max=8000,used=6100,requested=3600,retry_after_ms=3190", ms: 500 },
        { order: 10, model: "gemini-3.8-flash", outcome: "ok", ms: 500 },
      ],
    });
    expect(line).toContain("groq/m:burst/429(limit=tpm,max=8000,used=6100,requested=3600,retry_after_ms=3190)");
  });

  it("drops anything in the numbers field that is not a name, a number or punctuation", () => {
    const line = sectionLine({
      section: "thread",
      ms: 1,
      attempts: [{ order: 0, model: "groq:m", outcome: "failed", reason: "burst", status: 429, info: "limit=tpm key=sk_live_abc secret!", ms: 1 }],
    });
    expect(line).not.toMatch(/[ !]secret|sk_live/);
  });
});
