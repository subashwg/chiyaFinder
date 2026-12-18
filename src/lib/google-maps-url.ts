import type { LatLng } from "./schemas";

/**
 * Extracts latitude and longitude from full Google Maps URLs.
 * Prefers `!3dLAT!4dLNG` (the exact place pin) over `@LAT,LNG` (the viewport centre).
 */
export function extractLatLngFromGoogleMapsUrl(url: string): LatLng | null {
  const pinMatch = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/.exec(url);
  const viewMatch = /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(url);
  const match = pinMatch ?? viewMatch;
  if (!match) return null;

  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}
