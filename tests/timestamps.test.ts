import { describe, expect, it } from "vitest";
import { findTimestampMentions, stripTimestampMentions } from "@/lib/timestamps";

const corpus = "Do these for ten minutes before you speak. After 15 seconds of humming your voice warms up. We began at 3:15 sharp.";

describe("stripTimestampMentions", () => {
  it("drops a clause that opens a sentence, and capitalises what follows", () => {
    expect(stripTimestampMentions("At 25 seconds I started writing the solution in plain English.", corpus)).toBe(
      "I started writing the solution in plain English."
    );
    expect(stripTimestampMentions("After 53 seconds, we tried breaking things on purpose.", corpus)).toBe(
      "We tried breaking things on purpose."
    );
    expect(stripTimestampMentions("At the 2:03 mark the demo broke.", corpus)).toBe("The demo broke.");
    expect(stripTimestampMentions("At 25 seconds in, the model stalled.", corpus)).toBe("The model stalled.");
  });

  it("works on a sentence in the middle of a post and on a line after a blank line", () => {
    expect(stripTimestampMentions("It worked. At 40 seconds, the test passed.\n\nAt 0:53 it failed.", corpus)).toBe(
      "It worked. The test passed.\n\nIt failed."
    );
  });

  it("removes bracketed markers", () => {
    expect(stripTimestampMentions("The demo broke (0:25) and then recovered [53s 0:53].", corpus)).toBe("The demo broke and then recovered.");
  });

  it("leaves a time the talk really says", () => {
    expect(stripTimestampMentions("After 15 seconds of humming your voice warms up.", corpus)).toBe(
      "After 15 seconds of humming your voice warms up."
    );
    expect(stripTimestampMentions("We began at 3:15 sharp.", corpus)).toBe("We began at 3:15 sharp.");
    expect(stripTimestampMentions("Do this for ten minutes.", corpus)).toBe("Do this for ten minutes.");
  });

  it("leaves a marker in the middle of a sentence alone, for the claim check", () => {
    const text = "He stopped, at 25 seconds, to rewrite it.";
    expect(stripTimestampMentions(text, corpus)).toBe(text);
  });

  it("changes nothing in text that has no markers", () => {
    const text = "Her father drove a night bus.\n\nHe hummed at red lights, which took 5 minutes of patience.";
    expect(stripTimestampMentions(text, "unrelated")).toBe(text);
  });
});

describe("findTimestampMentions", () => {
  it("finds what is left after stripping, and what the talk does not say", () => {
    expect(findTimestampMentions("He stopped, at 25 seconds, to rewrite it.", corpus)).toEqual(["at 25 seconds"]);
    expect(findTimestampMentions("It failed at 0:53.", corpus)).toEqual(["at 0:53"]);
    expect(findTimestampMentions("Around 2 minutes in, it broke.", corpus)).toEqual(["Around 2 minutes in"]);
  });

  it("does not call a time of day or a duration the talk gave a marker", () => {
    expect(findTimestampMentions("We began at 3:15 sharp.", corpus)).toEqual([]);
    expect(findTimestampMentions("Hum for 15 seconds, then speak.", corpus)).toEqual([]);
    expect(findTimestampMentions("Meet at 9:30 pm.", "none")).toEqual([]);
  });
});
