export type Platform = "ios" | "android" | "other";
export type TravelMode = "walking" | "driving";

export interface Destination {
  lat: number;
  lng: number;
  placeId?: string;
}

export interface DirectionLink {
  id: "google" | "apple";
  label: string;
  href: string;
}

export interface DirectionLinks {
  primary: DirectionLink;
  alternatives: DirectionLink[];
}

/** Walk up to 1.5 km, otherwise assume a bike or car. */
export const WALKING_MAX_M = 1_500;

export function detectPlatform(userAgent: string, maxTouchPoints = 0): Platform {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return "ios";
  // iPadOS 13+ reports itself as a Mac, but has touch points.
  if (/Macintosh/i.test(userAgent) && maxTouchPoints > 1) return "ios";
  if (/Android/i.test(userAgent)) return "android";
  return "other";
}

export function pickTravelMode(distanceM: number | null): TravelMode {
  return distanceM !== null && distanceM > WALKING_MAX_M ? "driving" : "walking";
}

const coord = (n: number) => String(Number(n.toFixed(6)));

/**
 * Google Maps universal link. Opens the Google Maps app when installed (Android, iOS)
 * and the website otherwise. Origin is left out on purpose, so Maps uses the live location.
 * https://developers.google.com/maps/documentation/urls/get-started#directions-action
 */
export function googleMapsDirectionsUrl(dest: Destination, mode: TravelMode): string {
  const params = [`api=1`, `destination=${coord(dest.lat)},${coord(dest.lng)}`];
  // Demo ids are not real Google place ids, so they must not be sent.
  if (dest.placeId && !dest.placeId.startsWith("demo_")) {
    params.push(`destination_place_id=${encodeURIComponent(dest.placeId)}`);
  }
  params.push(`travelmode=${mode}`);
  return `https://www.google.com/maps/dir/?${params.join("&")}`;
}

/** Apple Maps link: dirflg d = driving, w = walking. Origin defaults to the current location. */
export function appleMapsDirectionsUrl(dest: Destination, mode: TravelMode): string {
  const flag = mode === "walking" ? "w" : "d";
  return `https://maps.apple.com/?daddr=${coord(dest.lat)},${coord(dest.lng)}&dirflg=${flag}`;
}

/**
 * iOS gets Apple Maps first (it is always installed) with Google Maps as an alternative.
 * Android and desktop get the Google Maps universal link, which Android hands to the app.
 */
export function getDirectionLinks(dest: Destination, platform: Platform, distanceM: number | null): DirectionLinks {
  const mode = pickTravelMode(distanceM);
  const google: DirectionLink = { id: "google", label: "Google Maps", href: googleMapsDirectionsUrl(dest, mode) };
  const apple: DirectionLink = { id: "apple", label: "Apple Maps", href: appleMapsDirectionsUrl(dest, mode) };
  return platform === "ios" ? { primary: apple, alternatives: [google] } : { primary: google, alternatives: [] };
}
