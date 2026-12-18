import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as nearby } from "@/app/api/places/nearby/route";
import { GET as search } from "@/app/api/places/search/route";
import { GET as detail } from "@/app/api/places/[id]/route";
import { placesCache } from "@/lib/cache";
import { SHOP_DAYS } from "@/lib/constants";
import type { DirectorySnapshot, ShopRecord } from "@/lib/places-service";
import { resetRateLimits } from "@/lib/rate-limit";
import { PlaceDetailResponseSchema, PlacesResponseSchema } from "@/lib/schemas";

const THAMEL = { lat: 27.7154, lng: 85.3123 };
const THAMEL_QS = `lat=${THAMEL.lat}&lng=${THAMEL.lng}`;
const req = (path: string, ip = "9.9.9.9") => new NextRequest(`http://localhost${path}`, { headers: { "x-forwarded-for": ip } });

const openWeek = SHOP_DAYS.map((day) => ({
  day,
  closed: false,
  opens: "00:00",
  closes: "23:59",
  closesNextDay: false,
}));

function makeTestShop(id: string, name: string, area: string, lat: number, lng: number, tags: string[], featured = false): ShopRecord {
  return {
    id,
    slug: name.toLowerCase().replace(/\s+/g, "-"),
    name,
    type: "tea_shop",
    area,
    address: `${area} Lane`,
    description: "In-memory test fixture.",
    latitude: lat,
    longitude: lng,
    googleMapsLink: null,
    phone: null,
    website: null,
    priceLevel: 1,
    tags,
    featured,
    permanentlyClosed: false,
    published: true,
    ratingAverage: null,
    ratingCount: null,
    openingHours: openWeek,
    photos: [],
  };
}

const TEST_SNAPSHOT: DirectorySnapshot = {
  areas: ["Lazimpat", "Patan", "Thamel"],
  shops: [
    makeTestShop("t1", "Chiya Courtyard", "Thamel", 27.7160, 85.3130, ["chiya", "masala"], true),
    makeTestShop("t2", "Corner Kettle", "Thamel", 27.7180, 85.3150, ["chiya", "milk tea"]),
    makeTestShop("t3", "Spiced Cup", "Lazimpat", 27.7210, 85.3180, ["masala", "cafe"]),
    makeTestShop("t4", "Boba Leaf", "Lazimpat", 27.7230, 85.3200, ["bubble", "tea"]),
    makeTestShop("t5", "Patan Pottery Tea", "Patan", 27.6730, 85.3250, ["chiya"], true),
    makeTestShop("t6", "Courtyard Brew", "Patan", 27.6740, 85.3260, ["cafe"]),
  ],
};

beforeEach(() => {
  resetRateLimits();
  placesCache.clear();
  delete process.env.RATE_LIMIT_PER_MINUTE;
  vi.spyOn(placesCache, "getOrSet").mockResolvedValue(TEST_SNAPSHOT);
});

describe("GET /api/places/nearby", () => {
  it("returns validated shops inside the radius, nearest first", async () => {
    const res = await nearby(req(`/api/places/nearby?${THAMEL_QS}&radius=2000`));
    expect(res.status).toBe(200);
    const body = PlacesResponseSchema.parse(await res.json());
    expect(body.source).toBe("cms");
    expect(body.places.length).toBe(4);
    const distances = body.places.map((p) => p.distanceM ?? Infinity);
    expect(distances.every((d) => d <= 2000 + 1)).toBe(true);
    expect(distances).toEqual([...distances].sort((a, b) => a - b));
  });

  it("returns fewer shops for a smaller radius", async () => {
    const wide = PlacesResponseSchema.parse(await (await nearby(req(`/api/places/nearby?${THAMEL_QS}&radius=5000`))).json());
    const tight = PlacesResponseSchema.parse(await (await nearby(req(`/api/places/nearby?${THAMEL_QS}&radius=250`))).json());
    expect(tight.places.length).toBeLessThan(wide.places.length);
  });

  it.each(["", "lat=abc&lng=1", "lat=91&lng=0", `${THAMEL_QS}&radius=10`, `${THAMEL_QS}&radius=999999`])("rejects bad input: %s", async (qs) => {
    const res = await nearby(req(`/api/places/nearby?${qs}`));
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("BAD_REQUEST");
  });

  it("sets a private cache header", async () => {
    const res = await nearby(req(`/api/places/nearby?${THAMEL_QS}`));
    expect(res.headers.get("cache-control")).toBe("private, max-age=60");
  });
});

describe("GET /api/places/search", () => {
  it("matches names and tags", async () => {
    const res = await search(req(`/api/places/search?q=masala&${THAMEL_QS}`));
    const body = PlacesResponseSchema.parse(await res.json());
    const names = body.places.map((p) => p.name);
    expect(names).toContain("Spiced Cup");
    expect(names).toContain("Chiya Courtyard");
    expect(names).not.toContain("Boba Leaf");
  });

  it("requires every word to match", async () => {
    const body = PlacesResponseSchema.parse(await (await search(req("/api/places/search?q=bubble+tea"))).json());
    expect(body.places.map((p) => p.name)).toEqual(["Boba Leaf"]);
  });

  it("returns an empty list, not an error, when nothing matches", async () => {
    const res = await search(req("/api/places/search?q=zzzzqq"));
    expect(res.status).toBe(200);
    expect(PlacesResponseSchema.parse(await res.json()).places).toEqual([]);
  });

  it("works without a location, using the area", async () => {
    const body = PlacesResponseSchema.parse(await (await search(req("/api/places/search?area=Kathmandu"))).json());
    expect(body.places.length).toBeGreaterThan(5);
    expect(body.places.every((p) => p.distanceM === null)).toBe(true);
  });

  it("rejects lat without lng and over-long queries", async () => {
    expect((await search(req("/api/places/search?lat=27.7"))).status).toBe(400);
    expect((await search(req(`/api/places/search?q=${"a".repeat(81)}`))).status).toBe(400);
  });
});

describe("GET /api/places/[id]", () => {
  const call = (id: string) => detail(req(`/api/places/${id}`), { params: Promise.resolve({ id }) });

  it("returns details for a shop found through the list", async () => {
    const list = PlacesResponseSchema.parse(await (await nearby(req(`/api/places/nearby?${THAMEL_QS}`))).json());
    const first = list.places[0];
    expect(first).toBeDefined();
    const res = await call(first!.id);
    expect(res.status).toBe(200);
    const body = PlaceDetailResponseSchema.parse(await res.json());
    expect(body.place.name).toBe(first!.name);
    expect(body.place.weekdayHours).toHaveLength(7);
    expect(body.place.lat).toBeCloseTo(first!.lat, 4);
    expect(body.place.lng).toBeCloseTo(first!.lng, 4);
  });

  it("answers 404 for an unknown shop and 400 for a malformed id", async () => {
    expect((await call("unknown_99")).status).toBe(404);
    expect((await call("bad$id")).status).toBe(400);
  });
});

describe("rate limiting", () => {
  it("answers 429 with Retry-After once the limit is passed", async () => {
    process.env.RATE_LIMIT_PER_MINUTE = "3";
    for (let i = 0; i < 3; i++) expect((await nearby(req(`/api/places/nearby?${THAMEL_QS}`, "7.7.7.7"))).status).toBe(200);
    const res = await nearby(req(`/api/places/nearby?${THAMEL_QS}`, "7.7.7.7"));
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await nearby(req(`/api/places/nearby?${THAMEL_QS}`, "8.8.8.8"))).status).toBe(200);
  });
});
