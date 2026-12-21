import { describe, expect, it } from "vitest";
import { SHOP_DAYS } from "@/lib/constants";
import {
  findNearbyDuplicate,
  findNearbyShopsWithinRadius,
  isValidGoogleMapsLink,
  normalizeShopName,
  prefillCoordsFromGoogleMapsLink,
  validateGoogleMapsLink,
  validateLatitude,
  validateLongitude,
  validateOpeningHours,
  validateTags,
} from "@/lib/shop-validators";

const validWeek = () =>
  SHOP_DAYS.map((day) => ({ day, closed: false, opens: "06:30", closes: "20:00", closesNextDay: false }));

describe("coordinate validators (Nepal bounds)", () => {
  it("accepts Nepal latitudes 26-31 and longitudes 80-89", () => {
    expect(validateLatitude(26)).toBe(true);
    expect(validateLatitude(27.7172)).toBe(true);
    expect(validateLatitude(31)).toBe(true);
    expect(validateLongitude(80)).toBe(true);
    expect(validateLongitude(85.324)).toBe(true);
    expect(validateLongitude(89)).toBe(true);
  });

  it("rejects out-of-range or non-numeric coordinates with clear messages", () => {
    expect(validateLatitude(25.99)).toMatch(/between 26 and 31/);
    expect(validateLatitude(31.01)).toMatch(/between 26 and 31/);
    expect(validateLatitude(NaN)).toMatch(/valid number/);
    expect(validateLongitude(79.99)).toMatch(/between 80 and 89/);
    expect(validateLongitude(89.01)).toMatch(/between 80 and 89/);
  });
});

describe("googleMapsLink validator and coordinate prefill", () => {
  it("allows only google.com/maps, maps.app.goo.gl, and goo.gl/maps", () => {
    expect(isValidGoogleMapsLink("https://www.google.com/maps/place/Test/@27.7,85.3,17z")).toBe(true);
    expect(isValidGoogleMapsLink("https://google.com/maps?q=27.7,85.3")).toBe(true);
    expect(isValidGoogleMapsLink("https://maps.app.goo.gl/xyz123")).toBe(true);
    expect(isValidGoogleMapsLink("https://goo.gl/maps/xyz123")).toBe(true);

    expect(validateGoogleMapsLink("")).toBe(true);
    expect(validateGoogleMapsLink(null)).toBe(true);
    expect(validateGoogleMapsLink("https://evil.example/maps")).toMatch(/google\.com\/maps/);
    expect(validateGoogleMapsLink("https://goo.gl/other")).toMatch(/google\.com\/maps/);
    expect(validateGoogleMapsLink("https://google.com/search?q=chiya")).toMatch(/google\.com\/maps/);
  });

  it("prefills empty coordinates from full Google Maps URLs without overwriting typed values", () => {
    const fullUrl = "https://www.google.com/maps/place/Shop/@27.7100,85.3100,17z/data=!3d27.7154!4d85.3123";
    expect(prefillCoordsFromGoogleMapsLink({ googleMapsLink: fullUrl, latitude: null, longitude: null })).toEqual({
      latitude: 27.7154,
      longitude: 85.3123,
    });

    // Never overwrite editor-typed values.
    expect(prefillCoordsFromGoogleMapsLink({ googleMapsLink: fullUrl, latitude: 27.67, longitude: 85.32 })).toEqual({
      latitude: 27.67,
      longitude: 85.32,
    });

    // Partial fill: only fills the missing coordinate.
    expect(prefillCoordsFromGoogleMapsLink({ googleMapsLink: fullUrl, latitude: 27.67, longitude: null })).toEqual({
      latitude: 27.67,
      longitude: 85.3123,
    });

    // Short links are never fetched or resolved.
    expect(
      prefillCoordsFromGoogleMapsLink({ googleMapsLink: "https://maps.app.goo.gl/short", latitude: null, longitude: null }),
    ).toEqual({ latitude: null, longitude: null });
  });
});

describe("opening hours validator", () => {
  it("accepts 7 valid days and closesNextDay shifts", () => {
    const week = validWeek();
    week[2] = { day: "wednesday", closed: false, opens: "18:00", closes: "02:00", closesNextDay: true };
    week[6] = { day: "sunday", closed: true, opens: "", closes: "", closesNextDay: false };
    expect(validateOpeningHours(week)).toBe(true);
  });

  it("rejects missing days, duplicate days, invalid HH:mm, and closes <= opens without closesNextDay", () => {
    expect(validateOpeningHours(validWeek().slice(0, 6))).toMatch(/all 7 days/);

    const dup = validWeek();
    dup[1] = { ...dup[0]! };
    expect(validateOpeningHours(dup)).toMatch(/Duplicate day/);

    const badTime = validWeek();
    badTime[0] = { day: "monday", closed: false, opens: "25:00", closes: "20:00", closesNextDay: false };
    expect(validateOpeningHours(badTime)).toMatch(/HH:mm/);

    const backwards = validWeek();
    backwards[0] = { day: "monday", closed: false, opens: "18:00", closes: "02:00", closesNextDay: false };
    expect(validateOpeningHours(backwards)).toMatch(/Closes next day/);
  });
});

describe("tags and duplicate validators", () => {
  it("enforces max 8 tags and max 24 chars per tag", () => {
    expect(validateTags(["masala", { tag: "matka" }])).toBe(true);
    expect(validateTags(Array.from({ length: 9 }, (_, i) => `tag-${i}`))).toMatch(/at most 8/);
    expect(validateTags(["a".repeat(25)])).toMatch(/maximum 24/);
  });

  it("detects same normalised name within 50 m and skips self or > 50 m", () => {
    expect(normalizeShopName("  Bhatti   Chiya-Point! ")).toBe("bhatti chiya point");

    const existing = [
      { id: "1", name: "Bhatti Chiya Point", latitude: 27.7154, longitude: 85.3123 },
      { id: "2", name: "Far Away Tea", latitude: 27.7200, longitude: 85.3200 },
    ];

    // ~15 m away with punctuation variation -> flagged
    expect(
      findNearbyDuplicate({ name: "Bhatti Chiya-Point", latitude: 27.7155, longitude: 85.31235 }, existing)?.id,
    ).toBe("1");

    // Same record being updated -> not flagged
    expect(
      findNearbyDuplicate({ id: "1", name: "Bhatti Chiya Point", latitude: 27.7154, longitude: 85.3123 }, existing),
    ).toBeNull();

    // ~110 m away -> allowed
    expect(
      findNearbyDuplicate({ name: "Bhatti Chiya Point", latitude: 27.7164, longitude: 85.3123 }, existing),
    ).toBeNull();
  });

  it("finds all nearby shops within 50 m sorted nearest-first regardless of name", () => {
    const existing = [
      { id: "a", name: "Alpha Tea", latitude: 27.71555, longitude: 85.3123 }, // ~17 m
      { id: "b", name: "Beta Coffee", latitude: 27.71541, longitude: 85.31231 }, // ~1 m
      { id: "c", name: "Gamma Stall", latitude: 27.7180, longitude: 85.3123 }, // ~290 m
    ];
    const hits = findNearbyShopsWithinRadius({ id: "b", latitude: 27.7154, longitude: 85.3123 }, existing, 50);
    expect(hits.map((h) => h.id)).toEqual(["a"]);
    expect(hits[0]!.distanceM).toBeLessThan(30);
  });
});
