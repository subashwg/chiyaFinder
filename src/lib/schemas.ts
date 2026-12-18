import { z } from "zod";

export function isSafeHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Our normalised shapes (what the browser sees)                       */
/* ------------------------------------------------------------------ */

export const LatLngSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
export type LatLng = z.infer<typeof LatLngSchema>;

export const PlaceSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  type: z.enum(["tea_shop", "cafe"]).default("tea_shop"),
  address: z.string().nullable(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  rating: z.number().min(0).max(5).nullable(),
  ratingCount: z.number().int().nonnegative().nullable(),
  /** 1 (budget) to 3 (pricey), or null when unknown. */
  priceLevel: z.number().int().min(0).max(4).nullable(),
  openNow: z.boolean().nullable(),
  /** Primary shop photo URL (~160px or ~480px card size), or null when none. */
  photoUrl: z.string().nullable(),
  /** Optional Google Maps URL stored in the CMS. */
  googleMapsLink: z.string().nullable().default(null),
  /** Straight-line distance from the person, in metres. Null when we do not know where they are. */
  distanceM: z.number().nonnegative().nullable(),
});
export type Place = z.infer<typeof PlaceSchema>;

export const PlaceDetailSchema = PlaceSchema.extend({
  description: z.string().nullable().default(null),
  photos: z.array(z.string()).default([]),
  phone: z.string().nullable(),
  website: z.string().nullable(),
  mapsUri: z.string().nullable(),
  /** Seven lines, Monday first, e.g. "Monday: 6:00 AM – 8:00 PM". */
  weekdayHours: z.array(z.string()),
  /** Today's hours without the weekday prefix, in the shop's own time zone. */
  todayHours: z.string().nullable(),
});
export type PlaceDetail = z.infer<typeof PlaceDetailSchema>;

export const SourceSchema = z.enum(["cms"]);
export type Source = z.infer<typeof SourceSchema>;

export const PlacesResponseSchema = z.object({
  source: SourceSchema,
  center: LatLngSchema,
  places: z.array(PlaceSchema),
  areas: z.array(z.string()).default([]),
});
export type PlacesResponse = z.infer<typeof PlacesResponseSchema>;

export const PlaceDetailResponseSchema = z.object({
  source: SourceSchema,
  place: PlaceDetailSchema,
});
export type PlaceDetailResponse = z.infer<typeof PlaceDetailResponseSchema>;

export const ApiErrorSchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
});

/* ------------------------------------------------------------------ */
/* Request validation                                                  */
/* ------------------------------------------------------------------ */

const lat = z.coerce.number().min(-90).max(90);
const lng = z.coerce.number().min(-180).max(180);
const radius = z.coerce.number().int().min(100).max(50_000);

export const NearbyQuerySchema = z.object({
  lat,
  lng,
  radius: radius.default(2_000),
});

export const SearchQuerySchema = z
  .object({
    q: z.string().trim().max(80).default(""),
    area: z.string().trim().max(80).optional(),
    lat: lat.optional(),
    lng: lng.optional(),
    radius: radius.default(2_000),
  })
  .refine((v) => (v.lat === undefined) === (v.lng === undefined), {
    message: "lat and lng must be given together",
  });

export const PlaceIdSchema = z.string().regex(/^[A-Za-z0-9_-]{1,256}$/);
