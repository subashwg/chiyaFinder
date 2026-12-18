import { beforeEach, describe, expect, it, vi } from "vitest";
import { TtlCache } from "@/lib/cache";
import { checkRateLimit, clientIp, resetRateLimits } from "@/lib/rate-limit";

describe("TtlCache", () => {
  it("serves the cached value until it expires", async () => {
    const cache = new TtlCache();
    let t = 0;
    const loader = vi.fn(async () => "value");
    await cache.getOrSet("k", 1000, loader, () => t);
    await cache.getOrSet("k", 1000, loader, () => t);
    expect(loader).toHaveBeenCalledTimes(1);
    t = 1001;
    await cache.getOrSet("k", 1000, loader, () => t);
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it("shares one request between simultaneous callers", async () => {
    const cache = new TtlCache();
    const loader = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 10));
      return 42;
    });
    const results = await Promise.all([cache.getOrSet("k", 1000, loader), cache.getOrSet("k", 1000, loader)]);
    expect(results).toEqual([42, 42]);
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it("does not cache failures", async () => {
    const cache = new TtlCache();
    const loader = vi.fn().mockRejectedValueOnce(new Error("boom")).mockResolvedValueOnce("ok");
    await expect(cache.getOrSet("k", 1000, loader)).rejects.toThrow("boom");
    await expect(cache.getOrSet("k", 1000, loader)).resolves.toBe("ok");
  });

  it("evicts the oldest entry when full", async () => {
    const cache = new TtlCache(2);
    const loader = vi.fn(async () => "v");
    await cache.getOrSet("a", 1000, loader);
    await cache.getOrSet("b", 1000, loader);
    await cache.getOrSet("c", 1000, loader);
    await cache.getOrSet("a", 1000, loader);
    expect(loader).toHaveBeenCalledTimes(4);
  });
});

describe("checkRateLimit", () => {
  beforeEach(() => resetRateLimits());

  it("allows up to the limit, then blocks until the window resets", () => {
    for (let i = 0; i < 3; i++) expect(checkRateLimit("ip", 3, 1000, 0).allowed).toBe(true);
    const blocked = checkRateLimit("ip", 3, 1000, 500);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(1);
    expect(checkRateLimit("ip", 3, 1000, 1001).allowed).toBe(true);
  });

  it("counts clients separately", () => {
    checkRateLimit("a", 1, 1000, 0);
    expect(checkRateLimit("a", 1, 1000, 1).allowed).toBe(false);
    expect(checkRateLimit("b", 1, 1000, 1).allowed).toBe(true);
  });
});

describe("clientIp", () => {
  it("takes the first forwarded address", () => {
    const req = new Request("http://x", { headers: { "x-forwarded-for": "1.2.3.4, 10.0.0.1" } });
    expect(clientIp(req)).toBe("1.2.3.4");
  });

  it("falls back to unknown", () => {
    expect(clientIp(new Request("http://x"))).toBe("unknown");
  });
});
