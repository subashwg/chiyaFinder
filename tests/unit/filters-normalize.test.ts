import { describe, expect, it } from "vitest";
import { activeFilterCount, applyFilters, DEFAULT_FILTERS, sortPlaces } from "@/lib/filters";

const shop = (over: Partial<{ openNow: boolean | null; rating: number | null; priceLevel: number | null; distanceM: number | null; ratingCount: number | null }> = {}) => ({
  openNow: true,
  rating: 4.2,
  priceLevel: 1,
  distanceM: 500,
  ratingCount: 50,
  ...over,
});

describe("applyFilters", () => {
  it("passes everything with the default filters", () => {
    const list = [shop(), shop({ openNow: null, rating: null, priceLevel: null })];
    expect(applyFilters(list, DEFAULT_FILTERS)).toHaveLength(2);
  });

  it("open now keeps only shops known to be open", () => {
    const list = [shop(), shop({ openNow: false }), shop({ openNow: null })];
    expect(applyFilters(list, { ...DEFAULT_FILTERS, openNow: true })).toHaveLength(1);
  });

  it("minimum rating drops unrated shops", () => {
    const list = [shop({ rating: 4.6 }), shop({ rating: 3.9 }), shop({ rating: null })];
    expect(applyFilters(list, { ...DEFAULT_FILTERS, minRating: 4 })).toHaveLength(1);
  });

  it("price cap keeps shops with unknown price", () => {
    const list = [shop({ priceLevel: 1 }), shop({ priceLevel: 3 }), shop({ priceLevel: null })];
    expect(applyFilters(list, { ...DEFAULT_FILTERS, maxPrice: 2 })).toHaveLength(2);
  });

  it("counts active filters", () => {
    expect(activeFilterCount(DEFAULT_FILTERS)).toBe(0);
    expect(activeFilterCount({ openNow: true, minRating: 4, maxPrice: 2 })).toBe(3);
  });
});

describe("sortPlaces", () => {
  const a = shop({ distanceM: 900, rating: 4.9, ratingCount: 10 });
  const b = shop({ distanceM: 100, rating: 4.9, ratingCount: 500 });
  const c = shop({ distanceM: null, rating: 3.0 });

  it("nearest puts unknown distances last", () => {
    expect(sortPlaces([a, c, b], "nearest")).toEqual([b, a, c]);
  });

  it("rating breaks ties by number of ratings", () => {
    expect(sortPlaces([a, c, b], "rating")).toEqual([b, a, c]);
  });

  it("popular keeps the server order", () => {
    expect(sortPlaces([c, a, b], "popular")).toEqual([c, a, b]);
  });
});
