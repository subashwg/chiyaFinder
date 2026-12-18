import { describe, expect, it, vi } from "vitest";
import { SHOP_DAYS } from "@/lib/constants";
import {
  findShopDetail,
  payloadDocToShopRecord,
  queryNearbyShops,
  querySearchShops,
  type DirectorySnapshot,
  type ShopRecord,
} from "@/lib/places-service";

const openAllWeek = SHOP_DAYS.map((day) => ({
  day,
  closed: false,
  opens: "06:00",
  closes: "22:00",
  closesNextDay: false,
}));

const makeShop = (over: Partial<ShopRecord> = {}): ShopRecord => ({
  id: "1",
  slug: "patan-brass",
  name: "Patan Brass Kettle",
  type: "tea_shop",
  area: "Patan",
  address: "Mangal Bazar",
  description: "Slow-simmered masala chiya.",
  latitude: 27.6728,
  longitude: 85.325,
  googleMapsLink: "https://maps.app.goo.gl/patan1",
  phone: "+977 980 000 0001",
  website: "https://example.com",
  priceLevel: 1,
  tags: ["masala", "matka"],
  featured: false,
  permanentlyClosed: false,
  published: true,
  ratingAverage: null,
  ratingCount: null,
  openingHours: openAllWeek,
  photos: [{ cardUrl: "/media/card.jpg", heroUrl: "/media/hero.jpg" }],
  ...over,
});

describe("payloadDocToShopRecord", () => {
  it("maps Payload Media sizes, priceLevel, tags and area", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const record = payloadDocToShopRecord({
      id: 42,
      slug: "patan-brass",
      name: "Patan Brass Kettle",
      type: "cafe",
      area: { id: 1, name: "Patan" },
      addressText: "Mangal Bazar",
      description: "Plain text note.",
      latitude: 27.6728,
      longitude: 85.325,
      priceLevel: "mid-range",
      tags: [{ tag: "masala" }, { tag: "cafe" }],
      featured: true,
      permanentlyClosed: false,
      _status: "published",
      ratingAverage: null,
      ratingCount: 0,
      photos: [
        {
          url: "/media/orig.jpg",
          sizes: {
            thumb: { url: "/media/thumb.jpg" },
            card: { url: "/media/card.jpg" },
            hero: { url: "/media/hero.jpg" },
          },
        },
      ],
      openingHours: openAllWeek,
    });

    expect(record).toMatchObject({
      id: "42",
      type: "cafe",
      area: "Patan",
      priceLevel: 2,
      tags: ["masala", "cafe"],
      featured: true,
      published: true,
      permanentlyClosed: false,
      photos: [{ cardUrl: "/media/card.jpg", heroUrl: "/media/hero.jpg" }],
    });

    // Invalid Nepal coordinate skips record and warns.
    expect(payloadDocToShopRecord({ id: 99, name: "Bad", latitude: 10, longitude: 85 })).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

describe("queryNearbyShops, querySearchShops and findShopDetail", () => {
  const snapshot: DirectorySnapshot = {
    areas: ["Bouddha", "Patan", "Thamel"],
    shops: [
      makeShop({ id: "1", name: "Far Featured Tea", area: "Bouddha", latitude: 27.7215, longitude: 85.362, featured: true }),
      makeShop({ id: "2", name: "Near Thamel Chiya", area: "Thamel", latitude: 27.7155, longitude: 85.3125, tags: ["chiya"] }),
      makeShop({ id: "3", name: "Draft Shop", area: "Thamel", latitude: 27.7154, longitude: 85.3123, published: false }),
      makeShop({ id: "4", name: "Closed Shop", area: "Thamel", latitude: 27.7154, longitude: 85.3123, permanentlyClosed: true }),
    ],
  };

  it("returns only published, non-closed shops within radius sorted nearest first", () => {
    const res = queryNearbyShops(snapshot, { lat: 27.7154, lng: 85.3123 }, 2000, new Date("2026-12-18T06:00:00Z"));
    expect(res.source).toBe("cms");
    expect(res.places.map((p) => p.id)).toEqual(["2"]);
    expect(res.areas).toEqual(["Bouddha", "Patan", "Thamel"]);
    expect(res.places[0]?.openNow).toBe(true);
  });

  it("orders featured first when searching without origin and excludes drafts/closed shops", () => {
    const popular = querySearchShops(snapshot, { q: "", radiusM: 2000 });
    expect(popular.places.map((p) => p.id)).toEqual(["1", "2"]);

    const byArea = querySearchShops(snapshot, { q: "", area: "Thamel", radiusM: 2000 });
    expect(byArea.places.map((p) => p.id)).toEqual(["2"]);

    const byWords = querySearchShops(snapshot, { q: "thamel chiya", radiusM: 2000 });
    expect(byWords.places.map((p) => p.id)).toEqual(["2"]);
  });

  it("returns detail only for published non-closed shops and uses hero photo size", () => {
    expect(findShopDetail(snapshot, "3")).toBeNull();
    expect(findShopDetail(snapshot, "4")).toBeNull();
    const detail = findShopDetail(snapshot, "2");
    expect(detail?.place.photoUrl).toBe("/media/hero.jpg");
    expect(detail?.place.photos).toEqual(["/media/hero.jpg"]);
  });
});
