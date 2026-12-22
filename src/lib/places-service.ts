import "server-only";
import config from "@payload-config";
import { getPayload } from "payload";
import { placesCache } from "./cache";
import { TOWN } from "./config";
import { centroid, haversineM, isWithinKm, sortByDistance } from "./geo";
import { computeOpeningHours, type OpeningHoursRow } from "./opening-hours";
import type { LatLng, Place, PlaceDetail, PlaceDetailResponse, PlacesResponse } from "./schemas";
import { extractTagValue, validateLatitude, validateLongitude } from "./shop-validators";

const ttlMs = () => (Number(process.env.PLACES_CACHE_TTL_SECONDS) || 300) * 1000;
const townCenter = (): LatLng => ({ lat: TOWN.lat, lng: TOWN.lng });

export interface ShopPhotoSizes {
  cardUrl: string | null;
  heroUrl: string | null;
}

export interface ShopRecord {
  id: string;
  slug: string;
  name: string;
  type: "tea_shop" | "cafe";
  area: string;
  address: string | null;
  description: string | null;
  latitude: number;
  longitude: number;
  googleMapsLink: string | null;
  phone: string | null;
  website: string | null;
  priceLevel: number | null;
  tags: string[];
  featured: boolean;
  permanentlyClosed: boolean;
  published: boolean;
  ratingAverage: number | null;
  ratingCount: number | null;
  openingHours: OpeningHoursRow[];
  photos: ShopPhotoSizes[];
}

export interface DirectorySnapshot {
  shops: ShopRecord[];
  areas: string[];
}

const PRICE_LEVEL_MAP: Record<string, number> = {
  budget: 1,
  "mid-range": 2,
  pricey: 3,
};

function mapPriceLevel(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isInteger(raw)) return raw;
  if (typeof raw === "string" && raw in PRICE_LEVEL_MAP) return PRICE_LEVEL_MAP[raw] ?? null;
  return null;
}

function extractMediaSizes(rawPhotos: unknown): ShopPhotoSizes[] {
  if (!Array.isArray(rawPhotos)) return [];
  const out: ShopPhotoSizes[] = [];
  for (const item of rawPhotos) {
    if (!item || typeof item !== "object") continue;
    const media = item as {
      url?: unknown;
      sizes?: {
        thumb?: { url?: unknown };
        card?: { url?: unknown };
        hero?: { url?: unknown };
      };
    };
    const baseUrl = typeof media.url === "string" ? media.url : null;
    const thumbUrl = typeof media.sizes?.thumb?.url === "string" ? media.sizes.thumb.url : null;
    const cardSizeUrl = typeof media.sizes?.card?.url === "string" ? media.sizes.card.url : null;
    const heroSizeUrl = typeof media.sizes?.hero?.url === "string" ? media.sizes.hero.url : null;

    const cardUrl = cardSizeUrl ?? thumbUrl ?? baseUrl;
    const heroUrl = heroSizeUrl ?? cardSizeUrl ?? baseUrl;
    if (cardUrl || heroUrl) {
      out.push({ cardUrl, heroUrl });
    }
  }
  return out;
}

/**
 * Converts a Payload `shops` document into a normalised `ShopRecord`.
 * Returns null (and logs a warning) if required Nepal coordinates or name are invalid.
 */
export function payloadDocToShopRecord(doc: unknown): ShopRecord | null {
  if (!doc || typeof doc !== "object") return null;
  const d = doc as Record<string, unknown>;
  const id = d.id !== undefined && d.id !== null ? String(d.id) : "";
  const name = typeof d.name === "string" ? d.name.trim() : "";
  const lat = typeof d.latitude === "number" ? d.latitude : NaN;
  const lng = typeof d.longitude === "number" ? d.longitude : NaN;

  if (!id || !name || validateLatitude(lat) !== true || validateLongitude(lng) !== true) {
    console.warn(`[cms] skipping invalid shop record (${id || "unknown"})`);
    return null;
  }

  let area = "";
  if (d.area && typeof d.area === "object" && typeof (d.area as { name?: unknown }).name === "string") {
    area = ((d.area as { name: string }).name).trim();
  } else if (typeof d.area === "string") {
    area = d.area.trim();
  }

  const tags = Array.isArray(d.tags)
    ? d.tags.map(extractTagValue).filter((t) => t.length > 0)
    : [];

  const openingHours: OpeningHoursRow[] = Array.isArray(d.openingHours)
    ? d.openingHours.map((entry) => {
        const row = (entry && typeof entry === "object" ? entry : {}) as Record<string, unknown>;
        return {
          day: typeof row.day === "string" ? row.day : null,
          closed: row.closed === true,
          opens: typeof row.opens === "string" ? row.opens : null,
          closes: typeof row.closes === "string" ? row.closes : null,
          closesNextDay: row.closesNextDay === true,
        };
      })
    : [];

  return {
    id,
    slug: typeof d.slug === "string" && d.slug.trim() ? d.slug.trim() : id,
    name,
    type: d.type === "cafe" ? "cafe" : "tea_shop",
    area,
    address: typeof d.addressText === "string" && d.addressText.trim() ? d.addressText.trim() : null,
    description: typeof d.description === "string" && d.description.trim() ? d.description.trim() : null,
    latitude: lat,
    longitude: lng,
    googleMapsLink: typeof d.googleMapsLink === "string" && d.googleMapsLink.trim() ? d.googleMapsLink.trim() : null,
    phone: typeof d.phone === "string" && d.phone.trim() ? d.phone.trim() : null,
    website: typeof d.website === "string" && d.website.trim() ? d.website.trim() : null,
    priceLevel: mapPriceLevel(d.priceLevel),
    tags,
    featured: d.featured === true,
    permanentlyClosed: d.permanentlyClosed === true,
    published: d._status === "published",
    ratingAverage: typeof d.ratingAverage === "number" && Number.isFinite(d.ratingAverage) ? d.ratingAverage : null,
    ratingCount: typeof d.ratingCount === "number" && Number.isFinite(d.ratingCount) ? d.ratingCount : null,
    openingHours,
    photos: extractMediaSizes(d.photos),
  };
}

export async function loadDirectorySnapshot(): Promise<DirectorySnapshot> {
  return placesCache.getOrSet("shops:published", ttlMs(), async () => {
    const payload = await getPayload({ config });
    const [shopsRes, areasRes] = await Promise.all([
      payload.find({
        collection: "shops",
        overrideAccess: false,
        where: {
          and: [
            { _status: { equals: "published" } },
            { permanentlyClosed: { not_equals: true } },
          ],
        },
        select: {
          slug: true,
          name: true,
          type: true,
          area: true,
          addressText: true,
          description: true,
          latitude: true,
          longitude: true,
          googleMapsLink: true,
          phone: true,
          website: true,
          priceLevel: true,
          tags: true,
          featured: true,
          permanentlyClosed: true,
          _status: true,
          ratingAverage: true,
          ratingCount: true,
          openingHours: true,
          photos: true,
        },
        limit: 1000,
        depth: 1,
      }),
      payload.find({
        collection: "areas",
        overrideAccess: false,
        select: {
          name: true,
        },
        limit: 500,
        sort: "name",
        depth: 0,
      }),
    ]);

    const shops = shopsRes.docs
      .map(payloadDocToShopRecord)
      .filter((s): s is ShopRecord => s !== null && s.published && !s.permanentlyClosed);

    const areas = areasRes.docs
      .map((a) => (typeof a.name === "string" ? a.name.trim() : ""))
      .filter(Boolean);

    return { shops, areas };
  });
}

export function shopToPlace(shop: ShopRecord, origin: LatLng | null, now: Date = new Date()): Place {
  const hours = computeOpeningHours(shop.openingHours, undefined, now);
  return {
    id: shop.id,
    name: shop.name,
    type: shop.type,
    address: shop.address ?? (shop.area || null),
    lat: shop.latitude,
    lng: shop.longitude,
    rating: shop.ratingAverage,
    ratingCount: shop.ratingCount,
    priceLevel: shop.priceLevel,
    openNow: hours.openNow,
    photoUrl: shop.photos[0]?.cardUrl ?? null,
    googleMapsLink: shop.googleMapsLink,
    distanceM: origin ? haversineM(origin, { lat: shop.latitude, lng: shop.longitude }) : null,
  };
}

export function shopToDetail(shop: ShopRecord, now: Date = new Date()): PlaceDetail {
  const base = shopToPlace(shop, null, now);
  const hours = computeOpeningHours(shop.openingHours, undefined, now);
  const photos = shop.photos
    .map((p) => p.heroUrl ?? p.cardUrl)
    .filter((u): u is string => Boolean(u));

  return {
    ...base,
    photoUrl: photos[0] ?? base.photoUrl,
    description: shop.description,
    photos,
    phone: shop.phone,
    website: shop.website,
    mapsUri: shop.googleMapsLink,
    weekdayHours: hours.weekdayHours,
    todayHours: hours.todayHours,
  };
}

function matchesQuery(shop: ShopRecord, q: string): boolean {
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = `${shop.name} ${shop.tags.join(" ")} ${shop.area}`.toLowerCase();
  return words.every((w) => haystack.includes(w));
}

function filterByArea(shops: readonly ShopRecord[], area: string): ShopRecord[] {
  const target = area.trim().toLowerCase();
  if (!target) return [...shops];
  const exact = shops.filter((s) => s.area.toLowerCase() === target);
  if (exact.length > 0) return exact;
  if (target === TOWN.name.toLowerCase()) {
    return shops.filter((s) => isWithinKm({ lat: s.latitude, lng: s.longitude }, townCenter(), TOWN.radiusKm));
  }
  return [];
}

function sortPopular(shops: readonly ShopRecord[]): ShopRecord[] {
  return [...shops].sort((a, b) => Number(b.featured) - Number(a.featured));
}

export function queryNearbyShops(
  snapshot: DirectorySnapshot,
  origin: LatLng,
  radiusM: number,
  now: Date = new Date(),
): PlacesResponse {
  const visibleShops = snapshot.shops.filter((s) => s.published && !s.permanentlyClosed);
  const places = visibleShops
    .map((s) => shopToPlace(s, origin, now))
    .filter((p) => (p.distanceM ?? Infinity) <= radiusM);
  return {
    source: "cms",
    center: origin,
    places: sortByDistance(places),
    areas: snapshot.areas,
  };
}

export interface SearchOptions {
  q: string;
  area?: string;
  origin?: LatLng;
  radiusM: number;
}

export function querySearchShops(
  snapshot: DirectorySnapshot,
  { q, area, origin }: SearchOptions,
  now: Date = new Date(),
): PlacesResponse {
  const visibleShops = snapshot.shops.filter((s) => s.published && !s.permanentlyClosed);
  let matched = visibleShops.filter((s) => matchesQuery(s, q));

  if (!origin && area) {
    matched = filterByArea(matched, area);
  }

  if (origin) {
    const places = sortByDistance(matched.map((s) => shopToPlace(s, origin, now)));
    return { source: "cms", center: origin, places, areas: snapshot.areas };
  }

  const places = sortPopular(matched).map((s) => shopToPlace(s, null, now));
  const center = centroid(places) ?? townCenter();
  return { source: "cms", center, places, areas: snapshot.areas };
}

export function findShopDetail(
  snapshot: DirectorySnapshot,
  id: string,
  now: Date = new Date(),
): PlaceDetailResponse | null {
  const shop = snapshot.shops.find((s) => s.published && !s.permanentlyClosed && (s.id === id || s.slug === id));
  return shop ? { source: "cms", place: shopToDetail(shop, now) } : null;
}

/** Tea shops within `radiusM` of the person, nearest first. */
export async function nearbyPlaces(origin: LatLng, radiusM: number): Promise<PlacesResponse> {
  const snapshot = await loadDirectorySnapshot();
  return queryNearbyShops(snapshot, origin, radiusM);
}

/**
 * Search across published, open shops: case-insensitive match on name, tags and area (every word must match).
 */
export async function searchPlaces(options: SearchOptions): Promise<PlacesResponse> {
  const snapshot = await loadDirectorySnapshot();
  return querySearchShops(snapshot, options);
}

/** Full details for one published, non-closed shop, or null when not found. */
export async function placeDetail(id: string): Promise<PlaceDetailResponse | null> {
  const snapshot = await loadDirectorySnapshot();
  return findShopDetail(snapshot, id);
}
