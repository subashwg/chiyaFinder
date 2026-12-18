import { describe, expect, it } from "vitest";
import { centroid, formatDistance, haversineM, isWithinKm, roundCoord, sortByDistance, walkingMinutes, withDistance } from "@/lib/geo";

describe("haversineM", () => {
  it("is zero for the same point", () => {
    expect(haversineM({ lat: 27.7, lng: 85.3 }, { lat: 27.7, lng: 85.3 })).toBe(0);
  });

  it("measures one degree of latitude as about 111.2 km", () => {
    const d = haversineM({ lat: 0, lng: 0 }, { lat: 1, lng: 0 });
    expect(d).toBeGreaterThan(111_100);
    expect(d).toBeLessThan(111_300);
  });

  it("is symmetric", () => {
    const a = { lat: 27.7172, lng: 85.324 };
    const b = { lat: 28.2096, lng: 83.9856 };
    expect(haversineM(a, b)).toBeCloseTo(haversineM(b, a), 6);
  });
});

describe("withDistance / sortByDistance", () => {
  const origin = { lat: 27.7172, lng: 85.324 };
  const near = withDistance({ id: "near", lat: 27.718, lng: 85.324 }, origin);
  const far = withDistance({ id: "far", lat: 27.73, lng: 85.324 }, origin);
  const unknown = withDistance({ id: "unknown", lat: 27.7, lng: 85.3 }, null);

  it("sets distance only when the origin is known", () => {
    expect(near.distanceM).toBeGreaterThan(0);
    expect(unknown.distanceM).toBeNull();
  });

  it("sorts nearest first and puts unknown distances last", () => {
    expect(sortByDistance([unknown, far, near]).map((p) => p.id)).toEqual(["near", "far", "unknown"]);
  });

  it("keeps the original order of ties and unknowns", () => {
    const a = { id: "a", distanceM: null };
    const b = { id: "b", distanceM: null };
    expect(sortByDistance([a, b]).map((p) => p.id)).toEqual(["a", "b"]);
  });

  it("does not mutate its input", () => {
    const input = [far, near];
    sortByDistance(input);
    expect(input.map((p) => p.id)).toEqual(["far", "near"]);
  });
});

describe("formatDistance", () => {
  it.each([
    [4, "10 m"],
    [38, "40 m"],
    [350, "350 m"],
    [994, "990 m"],
    [996, "1.0 km"],
    [1240, "1.2 km"],
    [9_960, "10.0 km"],
    [14_200, "14 km"],
    [4_200_000, "4,200 km"],
  ])("formats %d m as %s", (metres, text) => {
    expect(formatDistance(metres).text).toBe(text);
  });

  it("splits value and unit for the plate", () => {
    expect(formatDistance(1240)).toEqual({ value: "1.2", unit: "km", text: "1.2 km" });
  });
});

describe("walkingMinutes", () => {
  it("uses 80 m per minute and never returns less than 1", () => {
    expect(walkingMinutes(400)).toBe(5);
    expect(walkingMinutes(10)).toBe(1);
  });
});

describe("misc geo helpers", () => {
  it("rounds coordinates", () => {
    expect(roundCoord(27.71724, 3)).toBe(27.717);
    expect(roundCoord(85.32449, 3)).toBe(85.324);
  });

  it("finds a centroid, and null for nothing", () => {
    expect(centroid([])).toBeNull();
    expect(centroid([{ lat: 0, lng: 0 }, { lat: 2, lng: 4 }])).toEqual({ lat: 1, lng: 2 });
  });

  it("checks whether a point is local", () => {
    const town = { lat: 27.7172, lng: 85.324 };
    expect(isWithinKm({ lat: 27.72, lng: 85.33 }, town, 5)).toBe(true);
    expect(isWithinKm({ lat: 28.2096, lng: 83.9856 }, town, 25)).toBe(false);
  });
});
