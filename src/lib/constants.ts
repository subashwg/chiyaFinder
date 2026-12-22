export const NEPAL_BOUNDS = {
  latMin: 26,
  latMax: 31,
  lngMin: 80,
  lngMax: 89,
} as const;

export const MAX_DESCRIPTION_LENGTH = 600;
export const MAX_TAGS = 8;
export const MAX_TAG_LENGTH = 24;
export const DUPLICATE_RADIUS_M = 50;
export const MAX_PHOTOS = 3;
export const MAX_MEDIA_BYTES = 5 * 1024 * 1024;
export const ALLOWED_MEDIA_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export const SHOP_DAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

export type ShopDay = (typeof SHOP_DAYS)[number];
