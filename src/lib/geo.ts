import type { LatLng } from "./schemas";

const EARTH_RADIUS_M = 6_371_008.8;
const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance in metres. */
export function haversineM(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Round to N decimals. 3 decimals is roughly 110 m, which is what we cache by. */
export function roundCoord(value: number, decimals = 3): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

/** Returns a copy of the item with `distanceM` set from the origin (null when unknown). */
export function withDistance<T extends LatLng>(item: T, origin: LatLng | null): T & { distanceM: number | null } {
  return { ...item, distanceM: origin ? haversineM(origin, item) : null };
}

/** Nearest first. Items without a distance go last, original order kept (stable). */
export function sortByDistance<T extends { distanceM: number | null }>(items: readonly T[]): T[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const da = a.item.distanceM;
      const db = b.item.distanceM;
      if (da === null && db === null) return a.index - b.index;
      if (da === null) return 1;
      if (db === null) return -1;
      return da - db || a.index - b.index;
    })
    .map(({ item }) => item);
}

export interface FormattedDistance {
  value: string;
  unit: "m" | "km";
  text: string;
}

/** 38 -> "40 m", 1240 -> "1.2 km", 14200 -> "14 km". */
export function formatDistance(metres: number): FormattedDistance {
  const m = Math.max(0, metres);
  if (m < 995) {
    const rounded = Math.max(10, Math.round(m / 10) * 10);
    return { value: String(rounded), unit: "m", text: `${rounded} m` };
  }
  const km = m / 1000;
  const value = km < 10 ? km.toFixed(1) : Math.round(km).toLocaleString("en");
  return { value, unit: "km", text: `${value} km` };
}

/** Walking time in whole minutes at ~4.8 km/h (80 m per minute). Never less than 1. */
export function walkingMinutes(metres: number): number {
  return Math.max(1, Math.round(metres / 80));
}

export function centroid(points: readonly LatLng[]): LatLng | null {
  if (points.length === 0) return null;
  const sum = points.reduce((acc, p) => ({ lat: acc.lat + p.lat, lng: acc.lng + p.lng }), { lat: 0, lng: 0 });
  return { lat: sum.lat / points.length, lng: sum.lng / points.length };
}

/** True when `point` is within `km` of `center`. */
export function isWithinKm(point: LatLng, center: LatLng, km: number): boolean {
  return haversineM(point, center) <= km * 1000;
}
