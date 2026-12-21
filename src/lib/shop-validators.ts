import { DUPLICATE_RADIUS_M, MAX_TAG_LENGTH, MAX_TAGS, NEPAL_BOUNDS, SHOP_DAYS } from "./constants";
import { haversineM } from "./geo";
import { extractLatLngFromGoogleMapsUrl } from "./google-maps-url";

const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function parseHHMM(hhmm: string): number {
  const [h, m] = hhmm.split(":");
  return Number(h) * 60 + Number(m);
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

export function validateLatitude(value: unknown): string | true {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "Latitude is required and must be a valid number.";
  }
  if (value < NEPAL_BOUNDS.latMin || value > NEPAL_BOUNDS.latMax) {
    return `Latitude must be between ${NEPAL_BOUNDS.latMin} and ${NEPAL_BOUNDS.latMax} (within Nepal).`;
  }
  return true;
}

export function validateLongitude(value: unknown): string | true {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "Longitude is required and must be a valid number.";
  }
  if (value < NEPAL_BOUNDS.lngMin || value > NEPAL_BOUNDS.lngMax) {
    return `Longitude must be between ${NEPAL_BOUNDS.lngMin} and ${NEPAL_BOUNDS.lngMax} (within Nepal).`;
  }
  return true;
}

export function isValidGoogleMapsLink(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return false;
  const host = url.hostname.toLowerCase();
  if (host === "maps.app.goo.gl") return true;
  if (host === "goo.gl") return url.pathname.startsWith("/maps");
  if (host === "google.com" || host === "www.google.com" || host.endsWith(".google.com")) {
    return url.pathname === "/maps" || url.pathname.startsWith("/maps/");
  }
  return false;
}

export function validateGoogleMapsLink(value: unknown): string | true {
  if (value === null || value === undefined || value === "") return true;
  if (typeof value !== "string" || !isValidGoogleMapsLink(value.trim())) {
    return "Google Maps link must use google.com/maps, maps.app.goo.gl, or goo.gl/maps.";
  }
  return true;
}

export interface HoursRowInput {
  day?: unknown;
  closed?: unknown;
  opens?: unknown;
  closes?: unknown;
  closesNextDay?: unknown;
}

export function validateOpeningHours(rows: unknown): string | true {
  if (!Array.isArray(rows) || rows.length !== 7) {
    return "Opening hours must include all 7 days of the week (Monday to Sunday).";
  }

  const seenDays = new Set<string>();
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i] as HoursRowInput | undefined;
    if (!row || typeof row !== "object") {
      return `Opening hours entry ${i + 1} is invalid.`;
    }
    const day = typeof row.day === "string" ? row.day.toLowerCase() : "";
    if (!(SHOP_DAYS as readonly string[]).includes(day)) {
      return `Opening hours entry ${i + 1} has an invalid day.`;
    }
    if (seenDays.has(day)) {
      return `Duplicate day "${day}" in opening hours. Every day of the week must appear once.`;
    }
    seenDays.add(day);

    if (row.closed === true) continue;

    const opens = typeof row.opens === "string" ? row.opens.trim() : "";
    const closes = typeof row.closes === "string" ? row.closes.trim() : "";
    if (!HHMM_RE.test(opens)) {
      return `Opening time for ${day} must be HH:mm (24-hour format, e.g. 06:30).`;
    }
    if (!HHMM_RE.test(closes)) {
      return `Closing time for ${day} must be HH:mm (24-hour format, e.g. 20:00).`;
    }
    const closesNextDay = row.closesNextDay === true;
    if (!closesNextDay && parseHHMM(closes) <= parseHHMM(opens)) {
      return `Closing time for ${day} must be after opening time unless "Closes next day" is ticked.`;
    }
  }

  if (seenDays.size !== 7) {
    return "Every day from Monday to Sunday must be present in opening hours.";
  }
  return true;
}

export interface TagRowInput {
  tag?: unknown;
}

export function extractTagValue(item: unknown): string {
  if (typeof item === "string") return item.trim();
  if (item && typeof item === "object" && typeof (item as TagRowInput).tag === "string") {
    return ((item as TagRowInput).tag as string).trim();
  }
  return "";
}

export function validateTags(tags: unknown): string | true {
  if (tags === null || tags === undefined) return true;
  if (!Array.isArray(tags)) return "Tags must be a list.";
  if (tags.length > MAX_TAGS) {
    return `You can add at most ${MAX_TAGS} tags.`;
  }
  for (let i = 0; i < tags.length; i++) {
    const val = extractTagValue(tags[i]);
    if (!val) return `Tag ${i + 1} cannot be empty.`;
    if (val.length > MAX_TAG_LENGTH) {
      return `Tag "${val}" is too long (maximum ${MAX_TAG_LENGTH} characters).`;
    }
  }
  return true;
}

export function normalizeShopName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface DuplicateCandidate {
  id?: string | number | null;
  name: string;
  latitude: number;
  longitude: number;
}

export interface NearbyShopMatch extends DuplicateCandidate {
  distanceM: number;
  permanentlyClosed?: boolean;
}

export function findNearbyShopsWithinRadius(
  candidate: { id?: string | number | null; latitude: number; longitude: number },
  existing: readonly (DuplicateCandidate & { permanentlyClosed?: boolean })[],
  radiusM: number = DUPLICATE_RADIUS_M,
): NearbyShopMatch[] {
  const matches: NearbyShopMatch[] = [];
  for (const other of existing) {
    if (candidate.id !== undefined && candidate.id !== null && String(other.id) === String(candidate.id)) {
      continue;
    }
    const dist = haversineM(
      { lat: candidate.latitude, lng: candidate.longitude },
      { lat: other.latitude, lng: other.longitude },
    );
    if (dist <= radiusM) {
      matches.push({ ...other, distanceM: Math.round(dist) });
    }
  }
  return matches.sort((a, b) => a.distanceM - b.distanceM);
}

export function findNearbyDuplicate(
  candidate: DuplicateCandidate,
  existing: readonly DuplicateCandidate[],
  radiusM: number = DUPLICATE_RADIUS_M,
): DuplicateCandidate | null {
  const targetName = normalizeShopName(candidate.name);
  if (!targetName) return null;

  for (const other of existing) {
    if (candidate.id !== undefined && candidate.id !== null && String(other.id) === String(candidate.id)) {
      continue;
    }
    if (normalizeShopName(other.name) !== targetName) continue;
    const dist = haversineM(
      { lat: candidate.latitude, lng: candidate.longitude },
      { lat: other.latitude, lng: other.longitude },
    );
    if (dist <= radiusM) return other;
  }
  return null;
}

/**
 * Prefills latitude and longitude from a full Google Maps URL only when those
 * coordinate fields are empty. Never overwrites editor-typed coordinates.
 */
export function prefillCoordsFromGoogleMapsLink(input: {
  googleMapsLink?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}): { latitude?: number | null; longitude?: number | null } {
  const hasLat = typeof input.latitude === "number" && Number.isFinite(input.latitude);
  const hasLng = typeof input.longitude === "number" && Number.isFinite(input.longitude);
  if (hasLat && hasLng) {
    return { latitude: input.latitude, longitude: input.longitude };
  }
  if (!input.googleMapsLink) {
    return { latitude: input.latitude, longitude: input.longitude };
  }
  const extracted = extractLatLngFromGoogleMapsUrl(input.googleMapsLink);
  if (!extracted) {
    return { latitude: input.latitude, longitude: input.longitude };
  }
  return {
    latitude: hasLat ? input.latitude : extracted.lat,
    longitude: hasLng ? input.longitude : extracted.lng,
  };
}
