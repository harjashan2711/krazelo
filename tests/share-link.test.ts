import { describe, expect, it } from "vitest";
import { sampleCampaign } from "@/lib/mock-fixtures";
import { decodeShare, encodeShare, MAX_LINK_CHARS, toShared } from "@/lib/share-link";

describe("share links", () => {
  it("round-trips a piece of work through the link", async () => {
    const work = toShared(sampleCampaign(), "Dana Reyes");
    const link = await encodeShare(work);
    const back = await decodeShare(link);
    expect(back).toEqual(work);
    expect(back?.thread).toHaveLength(7);
    expect(back?.name).toBe("Dana Reyes");
  });

  it("keeps the transcript out, and the link short enough to send", async () => {
    const campaign = sampleCampaign();
    const work = toShared(campaign, "Dana");
    expect(JSON.stringify(work)).not.toContain(campaign.transcript?.[0]?.text ?? "###");
    expect((await encodeShare(work)).length).toBeLessThan(MAX_LINK_CHARS);
  });

  it("uses only characters that are safe in a link", async () => {
    expect(await encodeShare(toShared(sampleCampaign(), "x"))).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("accepts the fragment with its leading #", async () => {
    const link = await encodeShare(toShared(sampleCampaign(), "x"));
    expect(await decodeShare(`#${link}`)).not.toBeNull();
  });

  it("returns null for anything that is not a valid payload", async () => {
    expect(await decodeShare("")).toBeNull();
    expect(await decodeShare("not-a-real-payload")).toBeNull();
    expect(await decodeShare("!!!")).toBeNull();
    // Valid base64 and valid gzip, but not the right shape.
    const wrongShape = await encodeShare({ ...toShared(sampleCampaign(), "x"), v: 2 } as never);
    expect(await decodeShare(wrongShape)).toBeNull();
  });

  it("rejects a payload with an oversized field instead of trusting it", async () => {
    const huge = { ...toShared(sampleCampaign(), "x"), linkedin: "a".repeat(7000) };
    expect(await decodeShare(await encodeShare(huge))).toBeNull();
  });
});
