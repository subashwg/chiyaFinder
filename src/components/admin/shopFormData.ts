import type { FormState } from "payload";
import { computeShopCompleteness, type ShopCompletenessResult } from "@/lib/shopCompleteness";

export interface LiveShopFormValues {
  name: string;
  type: "tea_shop" | "cafe";
  area: unknown;
  latitude: number | null;
  longitude: number | null;
  addressText: string;
  googleMapsLink: string;
  description: string;
  tags: string[];
  photos: unknown[];
  openingHours: Array<{
    day?: unknown;
    closed?: unknown;
    opens?: unknown;
    closes?: unknown;
    closesNextDay?: unknown;
  }>;
  permanentlyClosed: boolean;
  _status: string;
  ratingAverage: number | null;
  ratingCount: number;
  createdBy: unknown;
  updatedBy: unknown;
}

function readOpeningHoursFromForm(fields: FormState): LiveShopFormValues["openingHours"] {
  const direct = fields["openingHours"]?.value;
  if (Array.isArray(direct) && direct.length > 0 && typeof direct[0] === "object" && direct[0] !== null) {
    return direct as LiveShopFormValues["openingHours"];
  }

  const indices = new Set<number>();
  for (const key of Object.keys(fields)) {
    const match = /^openingHours\.(\d+)\./.exec(key);
    if (match) indices.add(Number(match[1]));
  }
  if (indices.size === 0) return [];

  return [...indices]
    .sort((a, b) => a - b)
    .map((idx) => ({
      day: fields[`openingHours.${idx}.day`]?.value,
      closed: fields[`openingHours.${idx}.closed`]?.value,
      opens: fields[`openingHours.${idx}.opens`]?.value,
      closes: fields[`openingHours.${idx}.closes`]?.value,
      closesNextDay: fields[`openingHours.${idx}.closesNextDay`]?.value,
    }));
}

function readTagsFromForm(fields: FormState): string[] {
  const direct = fields["tags"]?.value;
  if (Array.isArray(direct)) {
    return direct
      .map((item) => {
        if (typeof item === "string") return item.trim();
        if (item && typeof item === "object" && typeof (item as { tag?: unknown }).tag === "string") {
          return ((item as { tag: string }).tag).trim();
        }
        return "";
      })
      .filter(Boolean);
  }

  const indices = new Set<number>();
  for (const key of Object.keys(fields)) {
    const match = /^tags\.(\d+)\.tag$/.exec(key);
    if (match) indices.add(Number(match[1]));
  }
  return [...indices]
    .sort((a, b) => a - b)
    .map((idx) => fields[`tags.${idx}.tag`]?.value)
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .map((v) => v.trim());
}

export function extractLiveShopValues(fields: FormState, savedDoc?: Record<string, unknown> | null): LiveShopFormValues {
  const latVal = fields["latitude"]?.value;
  const lngVal = fields["longitude"]?.value;
  const photosVal = fields["photos"]?.value;
  const typeVal = fields["type"]?.value === "cafe" ? "cafe" : "tea_shop";

  return {
    name: typeof fields["name"]?.value === "string" ? fields["name"].value : "",
    type: typeVal,
    area: fields["area"]?.value ?? null,
    latitude: typeof latVal === "number" && Number.isFinite(latVal) ? latVal : null,
    longitude: typeof lngVal === "number" && Number.isFinite(lngVal) ? lngVal : null,
    addressText: typeof fields["addressText"]?.value === "string" ? fields["addressText"].value : "",
    googleMapsLink: typeof fields["googleMapsLink"]?.value === "string" ? fields["googleMapsLink"].value : "",
    description: typeof fields["description"]?.value === "string" ? fields["description"].value : "",
    tags: readTagsFromForm(fields),
    photos: Array.isArray(photosVal) ? photosVal : [],
    openingHours: readOpeningHoursFromForm(fields),
    permanentlyClosed: fields["permanentlyClosed"]?.value === true,
    _status:
      typeof fields["_status"]?.value === "string"
        ? fields["_status"].value
        : typeof savedDoc?._status === "string"
          ? savedDoc._status
          : "draft",
    ratingAverage:
      typeof fields["ratingAverage"]?.value === "number"
        ? fields["ratingAverage"].value
        : typeof savedDoc?.ratingAverage === "number"
          ? savedDoc.ratingAverage
          : null,
    ratingCount:
      typeof fields["ratingCount"]?.value === "number"
        ? fields["ratingCount"].value
        : typeof savedDoc?.ratingCount === "number"
          ? savedDoc.ratingCount
          : 0,
    createdBy: fields["createdBy"]?.value ?? savedDoc?.createdBy ?? null,
    updatedBy: fields["updatedBy"]?.value ?? savedDoc?.updatedBy ?? null,
  };
}

export function computeLiveCompleteness(values: LiveShopFormValues): ShopCompletenessResult {
  return computeShopCompleteness({
    name: values.name,
    type: values.type,
    area: values.area,
    latitude: values.latitude,
    longitude: values.longitude,
    googleMapsLink: values.googleMapsLink,
    openingHours: values.openingHours,
    photos: values.photos,
    tags: values.tags,
    description: values.description,
    permanentlyClosed: values.permanentlyClosed,
    _status: values._status,
  });
}

export type ShopStepKey = "basics" | "location" | "hours" | "photos" | "status";

export const SHOP_STEP_KEYS: readonly ShopStepKey[] = ["basics", "location", "hours", "photos", "status"];

export const SHOP_STEP_NEXT_LABELS: readonly string[] = [
  "Next: 2 Location",
  "Next: 3 Hours",
  "Next: 4 Photos",
  "Next: 5 Status",
];

export function switchToShopTab(step: ShopStepKey): void {
  const index = SHOP_STEP_KEYS.indexOf(step);
  if (index < 0) return;
  const buttons = document.querySelectorAll<HTMLButtonElement>(".tabs-field__tab-button");
  const target = buttons[index];
  if (target) {
    target.click();
    target.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}
