import type { z } from "zod";
import {
  ApiErrorSchema,
  PlaceDetailResponseSchema,
  PlacesResponseSchema,
  type LatLng,
  type PlaceDetailResponse,
  type PlacesResponse,
} from "./schemas";

export type ApiErrorKind = "offline" | "rate" | "upstream" | "notfound" | "unknown";

export class ApiError extends Error {
  constructor(
    public readonly kind: ApiErrorKind,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const KIND_BY_STATUS = (status: number): ApiErrorKind =>
  status === 429 ? "rate" : status === 404 ? "notfound" : status >= 500 ? "upstream" : "unknown";

async function getJson<T>(url: string, schema: z.ZodType<T>, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { signal });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError("offline", "Can't reach the server. Check your connection and try again.");
  }

  if (!res.ok) {
    const body = ApiErrorSchema.safeParse(await res.json().catch(() => null));
    throw new ApiError(KIND_BY_STATUS(res.status), body.success ? body.data.error.message : "Something went wrong. Try again.");
  }

  const parsed = schema.safeParse(await res.json().catch(() => null));
  if (!parsed.success) throw new ApiError("unknown", "The server sent something unexpected. Try again.");
  return parsed.data;
}

export function fetchNearby(origin: LatLng, radiusM: number, signal?: AbortSignal): Promise<PlacesResponse> {
  const qs = new URLSearchParams({ lat: String(origin.lat), lng: String(origin.lng), radius: String(radiusM) });
  return getJson(`/api/places/nearby?${qs}`, PlacesResponseSchema, signal);
}

export interface SearchParams {
  q: string;
  area?: string;
  origin: LatLng | null;
  radiusM: number;
}

export function fetchSearch({ q, area, origin, radiusM }: SearchParams, signal?: AbortSignal): Promise<PlacesResponse> {
  const qs = new URLSearchParams({ q });
  if (origin) {
    qs.set("lat", String(origin.lat));
    qs.set("lng", String(origin.lng));
    qs.set("radius", String(radiusM));
  } else if (area) {
    qs.set("area", area);
  }
  return getJson(`/api/places/search?${qs}`, PlacesResponseSchema, signal);
}

export function fetchDetail(id: string, signal?: AbortSignal): Promise<PlaceDetailResponse> {
  return getJson(`/api/places/${encodeURIComponent(id)}`, PlaceDetailResponseSchema, signal);
}
