import {
  extractTagValue,
  validateGoogleMapsLink,
  validateLatitude,
  validateLongitude,
  validateOpeningHours,
} from "./shop-validators";

export type ShopTabKey = "basics" | "location" | "hours" | "photos" | "status";

export type ShopCheckKey =
  | "name"
  | "location"
  | "googleMapsLink"
  | "openingHours"
  | "photos"
  | "tags"
  | "description";

export interface ShopCompletenessInput {
  name?: unknown;
  type?: unknown;
  area?: unknown;
  latitude?: unknown;
  longitude?: unknown;
  googleMapsLink?: unknown;
  openingHours?: unknown;
  photos?: unknown;
  tags?: unknown;
  description?: unknown;
  permanentlyClosed?: unknown;
  _status?: unknown;
}

export interface ShopCheckItem {
  key: ShopCheckKey;
  label: string;
  missingLabel: string;
  passed: boolean;
  tab: ShopTabKey;
}

export interface ShopCompletenessResult {
  score: number;
  total: 7;
  plate: string;
  permanentlyClosed: boolean;
  published: boolean;
  checks: ShopCheckItem[];
  missing: ShopCheckItem[];
  summary: string;
  stepDone: Record<ShopTabKey, boolean>;
  attentionSentence: string | null;
  attentionAction: { label: string; tab: ShopTabKey } | null;
}

function hasAreaValue(area: unknown): boolean {
  if (typeof area === "number" && Number.isFinite(area)) return true;
  if (typeof area === "string" && area.trim().length > 0) return true;
  if (area && typeof area === "object" && "id" in area) {
    const id = (area as { id?: unknown }).id;
    return id !== null && id !== undefined && String(id).trim().length > 0;
  }
  return false;
}

function hasNonEmptyTags(tags: unknown): boolean {
  if (!Array.isArray(tags) || tags.length === 0) return false;
  return tags.some((t) => extractTagValue(t).length > 0);
}

function hasNonEmptyPhotos(photos: unknown): boolean {
  return Array.isArray(photos) && photos.length > 0;
}

/**
 * Computes the 7 completeness checks for a Shop across the Dashboard, Shops list, and Shop form.
 * Closed-for-good shops are flagged so UI surfaces show "Shown as closed, never in Open now".
 */
export function computeShopCompleteness(input: ShopCompletenessInput): ShopCompletenessResult {
  const permanentlyClosed = input.permanentlyClosed === true;
  const published = input._status === "published";

  const hasName = typeof input.name === "string" && input.name.trim().length > 0;
  const hasArea = hasAreaValue(input.area);
  const hasCoords = validateLatitude(input.latitude) === true && validateLongitude(input.longitude) === true;
  const hasMapsLink =
    typeof input.googleMapsLink === "string" &&
    input.googleMapsLink.trim().length > 0 &&
    validateGoogleMapsLink(input.googleMapsLink) === true;
  const hasHours = validateOpeningHours(input.openingHours) === true;
  const hasPhotos = hasNonEmptyPhotos(input.photos);
  const hasTags = hasNonEmptyTags(input.tags);
  const hasDescription = typeof input.description === "string" && input.description.trim().length > 0;

  const checks: ShopCheckItem[] = [
    {
      key: "name",
      label: "Name",
      missingLabel: "no name",
      passed: hasName,
      tab: "basics",
    },
    {
      key: "location",
      label: "Area and location",
      missingLabel: "no area or coordinates",
      passed: hasArea && hasCoords,
      tab: "location",
    },
    {
      key: "googleMapsLink",
      label: "Google Maps link",
      missingLabel: "no link",
      passed: hasMapsLink,
      tab: "location",
    },
    {
      key: "openingHours",
      label: "Opening hours",
      missingLabel: "no hours",
      passed: hasHours,
      tab: "hours",
    },
    {
      key: "photos",
      label: "At least one photo",
      missingLabel: "no photo",
      passed: hasPhotos,
      tab: "photos",
    },
    {
      key: "tags",
      label: "Tags",
      missingLabel: "no tags",
      passed: hasTags,
      tab: "basics",
    },
    {
      key: "description",
      label: "Description",
      missingLabel: "no description",
      passed: hasDescription,
      tab: "basics",
    },
  ];

  const missing = checks.filter((c) => !c.passed);
  const score = checks.length - missing.length;
  const plate = `${score} of 7`;

  let summary = "Ready for the app";
  if (permanentlyClosed) {
    summary = "Shown as closed, never in Open now";
  } else if (missing.length > 0) {
    const firstTwo = missing.slice(0, 2).map((m) => m.missingLabel);
    const joined = firstTwo.join(", ");
    summary = joined.charAt(0).toUpperCase() + joined.slice(1);
  }

  const stepDone: Record<ShopTabKey, boolean> = {
    basics: hasName && (input.type === "tea_shop" || input.type === "cafe") && hasArea,
    location: hasCoords,
    hours: hasHours,
    photos: hasPhotos,
    status: published || permanentlyClosed,
  };

  let attentionSentence: string | null = null;
  let attentionAction: { label: string; tab: ShopTabKey } | null = null;

  if (!permanentlyClosed) {
    if (!published) {
      attentionSentence = missing.length > 0
        ? `Saved as a draft (${summary.toLowerCase()}).`
        : "Saved as a draft and ready to publish.";
      attentionAction = { label: "Finish and publish", tab: missing[0]?.tab ?? "status" };
    } else if (missing.length > 0) {
      const first = missing[0]!;
      attentionSentence = `Published, but ${first.missingLabel}${missing.length > 1 ? ` and ${missing.length - 1} more item${missing.length > 2 ? "s" : ""}` : ""}.`;
      const labelByKey: Record<ShopCheckKey, string> = {
        name: "Add name",
        location: "Add location",
        googleMapsLink: "Add link",
        openingHours: "Add hours",
        photos: "Add photo",
        tags: "Add tags",
        description: "Add description",
      };
      attentionAction = { label: labelByKey[first.key], tab: first.tab };
    }
  }

  return {
    score,
    total: 7,
    plate,
    permanentlyClosed,
    published,
    checks,
    missing,
    summary,
    stepDone,
    attentionSentence,
    attentionAction,
  };
}
