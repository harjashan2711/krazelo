import { afterEach, describe, expect, it, vi } from "vitest";

async function siteUrl(value: string | undefined) {
  vi.resetModules();
  if (value === undefined) vi.stubEnv("NEXT_PUBLIC_SITE_URL", undefined as unknown as string);
  else vi.stubEnv("NEXT_PUBLIC_SITE_URL", value);
  return (await import("@/lib/site")).SITE_URL;
}

describe("SITE_URL", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("uses NEXT_PUBLIC_SITE_URL without a trailing slash", async () => {
    expect(await siteUrl("https://krazelo.example")).toBe("https://krazelo.example");
    expect(await siteUrl(" https://krazelo.example/ ")).toBe("https://krazelo.example");
  });

  it("falls back to the local server when unset or blank, so new URL() never sees an empty string", async () => {
    expect(await siteUrl(undefined)).toBe("http://localhost:3000");
    expect(await siteUrl("  ")).toBe("http://localhost:3000");
  });
});
