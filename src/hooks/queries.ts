"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ApiError, fetchDetail, fetchNearby, fetchSearch } from "@/lib/api-client";
import { roundCoord } from "@/lib/geo";
import type { LatLng, PlacesResponse } from "@/lib/schemas";

/** Retry once for flaky networks, but never for "slow down" or "not found". */
const retry = (count: number, error: unknown) =>
  count < 1 && !(error instanceof ApiError && (error.kind === "rate" || error.kind === "notfound"));

/** 4 decimals is about 11 m. The same rounded point is used in the key and the request. */
const snap = (p: LatLng): LatLng => ({ lat: roundCoord(p.lat, 4), lng: roundCoord(p.lng, 4) });

export function useNearbyQuery(origin: LatLng | null, radiusM: number, enabled: boolean) {
  const o = origin ? snap(origin) : null;
  return useQuery({
    queryKey: ["nearby", o?.lat, o?.lng, radiusM],
    queryFn: ({ signal }) => fetchNearby(o as LatLng, radiusM, signal),
    enabled: enabled && o !== null,
    placeholderData: keepPreviousData,
    retry,
  });
}

export function useSearchQuery(
  params: { q: string; area: string; origin: LatLng | null; radiusM: number },
  enabled: boolean,
  initialData?: PlacesResponse,
) {
  const o = params.origin ? snap(params.origin) : null;
  return useQuery({
    queryKey: ["search", params.q, o ? null : params.area, o?.lat, o?.lng, o ? params.radiusM : null],
    queryFn: ({ signal }) => fetchSearch({ q: params.q, area: params.area, origin: o, radiusM: params.radiusM }, signal),
    enabled,
    initialData,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
    retry,
  });
}

export function usePlaceDetailQuery(id: string) {
  return useQuery({
    queryKey: ["detail", id],
    queryFn: ({ signal }) => fetchDetail(id, signal),
    staleTime: 5 * 60_000,
    retry,
  });
}
