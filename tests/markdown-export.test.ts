import { describe, expect, it } from "vitest";
import { campaignToMarkdown } from "@/lib/format";
import { sampleCampaign } from "@/lib/mock-fixtures";

describe("campaignToMarkdown", () => {
  const campaign = () => ({ ...sampleCampaign(), videoId: "dQw4w9WgXcQ", youtubeUrl: "https://youtu.be/dQw4w9WgXcQ" });

  it("makes a titled document with every section", () => {
    const md = campaignToMarkdown(campaign());
    expect(md.startsWith("# Why our onboarding went from 14 days to 3\n")).toBe(true);
    for (const heading of ["## X thread", "## LinkedIn post", "## Newsletter", "## Clip moments", "## Opening hooks"]) {
      expect(md).toContain(heading);
    }
    expect(md).toContain("[Watch the source](https://youtu.be/dQw4w9WgXcQ)");
  });

  it("links each cited moment to that second of the video", () => {
    const md = campaignToMarkdown(campaign());
    expect(md).toContain("*Said at [0:22](https://youtu.be/dQw4w9WgXcQ?t=22)*");
    expect(md).toContain("[5:01](https://youtu.be/dQw4w9WgXcQ?t=301)");
  });

  it("numbers the thread when asked, and not when not", () => {
    expect(campaignToMarkdown(campaign(), true)).toContain("**1/7**");
    expect(campaignToMarkdown(campaign(), false)).not.toContain("**1/7**");
  });

  it("keeps plain timecodes when there is no video to link to", () => {
    const pasted = { ...sampleCampaign(), videoId: "paste", youtubeUrl: "" };
    const md = campaignToMarkdown(pasted);
    expect(md).toContain("*Said at 0:22*");
    expect(md).toContain("Pasted transcript");
    expect(md).not.toContain("youtu.be");
  });

  it("states each clip's verification so a reader can see which quotes were checked", () => {
    expect(campaignToMarkdown(campaign())).toMatch(/Verified/);
  });

  it("leaves out sections that are empty instead of printing empty headings", () => {
    const c = { ...campaign(), newsletter: "", hooks: [], clips: [] };
    const md = campaignToMarkdown(c);
    expect(md).not.toContain("## Newsletter");
    expect(md).not.toContain("## Opening hooks");
    expect(md).not.toContain("## Clip moments");
  });
});
