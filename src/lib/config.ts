// Shared (client + server) configuration. NEXT_PUBLIC_* values are inlined at build time,
// so each one has to be referenced as a literal `process.env.NEXT_PUBLIC_X`.

function num(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return value !== undefined && value !== "" && Number.isFinite(n) ? n : fallback;
}

export const TOWN = {
  name: process.env.NEXT_PUBLIC_TOWN_NAME || "Kathmandu",
  lat: num(process.env.NEXT_PUBLIC_TOWN_LAT, 27.7172),
  lng: num(process.env.NEXT_PUBLIC_TOWN_LNG, 85.324),
  /** People within this distance of the town centre count as local. */
  radiusKm: num(process.env.NEXT_PUBLIC_TOWN_RADIUS_KM, 25),
} as const;

export const RADIUS = {
  min: 500,
  max: 10_000,
  step: 500,
  default: 2_000,
} as const;

export const DEFAULT_OSM_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const OSM_TILE_URL = process.env.NEXT_PUBLIC_TILE_URL || DEFAULT_OSM_TILE_URL;
