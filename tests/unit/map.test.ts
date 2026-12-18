import { describe, expect, it, vi } from "vitest";
import { MAX_MAP_ZOOM, OSM_ATTRIBUTION, mapFitPoints, type MapProps } from "@/components/map-types";
import { DEFAULT_OSM_TILE_URL } from "@/lib/config";
import type { Place } from "@/lib/schemas";

const place = (id: string, lat: number, lng: number): Place => ({
  id,
  name: `Shop ${id}`,
  type: "tea_shop",
  address: "Kathmandu",
  lat,
  lng,
  rating: null,
  ratingCount: null,
  priceLevel: 1,
  openNow: true,
  photoUrl: null,
  googleMapsLink: null,
  distanceM: 100,
});

describe("LeafletMap configuration and props", () => {
  it("caps zoom at 18 and includes required OpenStreetMap attribution", () => {
    expect(MAX_MAP_ZOOM).toBe(18);
    expect(OSM_ATTRIBUTION).toContain("OpenStreetMap");
    expect(OSM_ATTRIBUTION).toContain("contributors");
    expect(DEFAULT_OSM_TILE_URL).toBe("https://tile.openstreetmap.org/{z}/{x}/{y}.png");
  });

  it("allows swapping tile URL via NEXT_PUBLIC_TILE_URL", async () => {
    const prev = process.env.NEXT_PUBLIC_TILE_URL;
    process.env.NEXT_PUBLIC_TILE_URL = "https://tiles.example.org/{z}/{x}/{y}.png";
    vi.resetModules();
    const { OSM_TILE_URL } = await import("@/lib/config");
    expect(OSM_TILE_URL).toBe("https://tiles.example.org/{z}/{x}/{y}.png");
    if (prev === undefined) delete process.env.NEXT_PUBLIC_TILE_URL;
    else process.env.NEXT_PUBLIC_TILE_URL = prev;
  });

  it("collects fit points from places and optional user origin and satisfies MapProps", () => {
    const p1 = place("1", 27.71, 85.31);
    const origin = { lat: 27.72, lng: 85.32 };
    expect(mapFitPoints([p1], origin)).toEqual([
      [27.71, 85.31],
      [27.72, 85.32],
    ]);
    expect(mapFitPoints([], null)).toEqual([]);

    const props: MapProps = {
      places: [p1],
      origin,
      fallbackCenter: { lat: 27.7172, lng: 85.324 },
      radiusM: 2000,
      selectedId: "1",
      onSelect: () => {},
      fitKey: "nearby:1",
    };
    expect(props.selectedId).toBe("1");
  });
});
