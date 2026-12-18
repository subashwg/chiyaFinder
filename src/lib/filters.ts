import type { Place } from "./schemas";

export interface Filters {
  openNow: boolean;
  /** 0 means any rating. */
  minRating: number;
  /** Highest price level allowed (1-3), or null for any. Shops with no price info always pass. */
  maxPrice: number | null;
}

export const DEFAULT_FILTERS: Filters = { openNow: false, minRating: 0, maxPrice: null };

export type SortKey = "nearest" | "rating" | "popular";

export function applyFilters<T extends Pick<Place, "openNow" | "rating" | "priceLevel">>(
  places: readonly T[],
  filters: Filters,
): T[] {
  return places.filter((p) => {
    if (filters.openNow && p.openNow !== true) return false;
    if (filters.minRating > 0 && (p.rating === null || p.rating < filters.minRating)) return false;
    if (filters.maxPrice !== null && p.priceLevel !== null && p.priceLevel > filters.maxPrice) return false;
    return true;
  });
}

export function activeFilterCount(filters: Filters): number {
  return Number(filters.openNow) + Number(filters.minRating > 0) + Number(filters.maxPrice !== null);
}

export function sortPlaces<T extends Pick<Place, "distanceM" | "rating" | "ratingCount">>(
  places: readonly T[],
  key: SortKey,
): T[] {
  const list = [...places];
  if (key === "popular") return list;
  if (key === "rating") {
    return list.sort(
      (a, b) => (b.rating ?? -1) - (a.rating ?? -1) || (b.ratingCount ?? 0) - (a.ratingCount ?? 0),
    );
  }
  return list.sort((a, b) => {
    if (a.distanceM === null && b.distanceM === null) return 0;
    if (a.distanceM === null) return 1;
    if (b.distanceM === null) return -1;
    return a.distanceM - b.distanceM;
  });
}
