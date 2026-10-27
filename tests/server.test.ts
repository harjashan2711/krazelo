import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TtlCache } from "@/lib/server/cache";
import { markModelFailure, markModelSuccess, orderByHealth } from "@/lib/server/models";
import { rateLimit } from "@/lib/server/ratelimit";
import { planForPrice } from "@/lib/stripe";
import { PLANS } from "@/lib/plans";

describe("TtlCache", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("expires entries after the ttl", () => {
    const cache = new TtlCache<string>(10, 1_000);
    cache.set("a", "1");
    expect(cache.get("a")).toBe("1");
    vi.advanceTimersByTime(1_001);
    expect(cache.get("a")).toBeUndefined();
  });

  it("evicts the least recently used entry when full", () => {
    const cache = new TtlCache<number>(2, 60_000);
    cache.set("a", 1);
    cache.set("b", 2);
    cache.get("a"); // a is now the most recent
    cache.set("c", 3);
    expect(cache.get("b")).toBeUndefined();
    expect(cache.get("a")).toBe(1);
    expect(cache.get("c")).toBe(3);
  });
});

describe("rateLimit", () => {
  it("allows up to the limit, then blocks with a retry time", () => {
    const key = `test-${Math.random()}`;
    const t0 = 1_000_000;
    expect(rateLimit(key, 2, 60_000, t0).ok).toBe(true);
    expect(rateLimit(key, 2, 60_000, t0 + 10).ok).toBe(true);
    const blocked = rateLimit(key, 2, 60_000, t0 + 20);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
    // The window slides: the first hit has expired a minute later.
    expect(rateLimit(key, 2, 60_000, t0 + 60_001).ok).toBe(true);
  });

  it("keeps callers separate", () => {
    const a = `a-${Math.random()}`;
    const b = `b-${Math.random()}`;
    rateLimit(a, 1, 60_000);
    expect(rateLimit(a, 1, 60_000).ok).toBe(false);
    expect(rateLimit(b, 1, 60_000).ok).toBe(true);
  });
});

describe("model health ordering", () => {
  it("moves a failed model to the back, and restores it on success", () => {
    const chain = ["primary-test-model", "fallback-test-model"];
    expect(orderByHealth(chain)).toEqual(chain);
    markModelFailure("primary-test-model");
    expect(orderByHealth(chain)).toEqual(["fallback-test-model", "primary-test-model"]);
    markModelSuccess("primary-test-model");
    expect(orderByHealth(chain)).toEqual(chain);
  });
});

describe("plans", () => {
  it("maps Stripe prices to plans and defaults to free", () => {
    vi.stubEnv("STRIPE_PRICE_CREATOR", "price_creator_1");
    vi.stubEnv("STRIPE_PRICE_PRO", "price_pro_1");
    expect(planForPrice("price_creator_1")).toBe("creator");
    expect(planForPrice("price_pro_1")).toBe("pro");
    expect(planForPrice("price_unknown")).toBe("free");
    expect(planForPrice(undefined)).toBe("free");
    vi.unstubAllEnvs();
  });

  it("keeps plan limits increasing with price", () => {
    const sorted = [...PLANS].sort((a, b) => a.price - b.price);
    expect(sorted.map((p) => p.videos)).toEqual([...sorted.map((p) => p.videos)].sort((a, b) => a - b));
    expect(PLANS.find((p) => p.id === "free")?.price).toBe(0);
  });
});
