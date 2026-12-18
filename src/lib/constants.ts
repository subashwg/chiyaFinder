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

/** Original shipped dummy shop names (plus any generated sample names) for cleanup-demo-data.ts. */
export const DEMO_SHOP_NAMES = [
  "Sunrise Chiya Pasal",
  "Tin Roof Tea Corner",
  "Masala Cup",
  "Gola Chiya Ghar",
  "Steel Glass Tea House",
  "Newari Chiya Tol",
  "Kettle and Kin",
  "Morning Chowk Tea Stall",
  "Himali Bubble Tea",
  "Dhunge Dhara Chiya",
  "Lalupate Tea Lounge",
  "Bridge Side Chiya",
  "Pahenlo Masala Chiya",
  "Hilltop Tea Terrace",
  "Lakeside Chiya Corner",
  "Phewa Tea Stall",
] as const;
