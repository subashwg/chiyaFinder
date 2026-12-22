export interface AdminShopSummary {
  id: string | number;
  name?: string;
  latitude?: number;
  longitude?: number;
  area?: number | string | { id?: number | string; name?: string } | null;
  permanentlyClosed?: boolean;
  _status?: string;
}

export interface AdminAreaSummary {
  id: string | number;
  name: string;
}

const CACHE_TTL_MS = 15_000;

let shopsCache: { data: AdminShopSummary[]; expiresAt: number } | null = null;
let shopsInflight: Promise<AdminShopSummary[]> | null = null;

let areasCache: { data: AdminAreaSummary[]; expiresAt: number } | null = null;
let areasInflight: Promise<AdminAreaSummary[]> | null = null;

const SHOPS_SUMMARY_URL =
  "/api/shops?limit=500&depth=0" +
  "&select[id]=true&select[name]=true&select[latitude]=true&select[longitude]=true" +
  "&select[area]=true&select[permanentlyClosed]=true&select[_status]=true";

const AREAS_SUMMARY_URL = "/api/areas?limit=200&depth=0&sort=name&select[id]=true&select[name]=true";

export async function getAdminShopsSummary(): Promise<AdminShopSummary[]> {
  const now = Date.now();
  if (shopsCache && shopsCache.expiresAt > now) {
    return shopsCache.data;
  }
  if (shopsInflight) return shopsInflight;

  shopsInflight = fetch(SHOPS_SUMMARY_URL)
    .then(async (res) => {
      if (!res.ok) return [];
      const json = (await res.json()) as { docs?: AdminShopSummary[] };
      const docs = json.docs ?? [];
      shopsCache = { data: docs, expiresAt: Date.now() + CACHE_TTL_MS };
      return docs;
    })
    .finally(() => {
      shopsInflight = null;
    });

  return shopsInflight;
}

export async function getAdminAreasSummary(): Promise<AdminAreaSummary[]> {
  const now = Date.now();
  if (areasCache && areasCache.expiresAt > now) {
    return areasCache.data;
  }
  if (areasInflight) return areasInflight;

  areasInflight = fetch(AREAS_SUMMARY_URL)
    .then(async (res) => {
      if (!res.ok) return [];
      const json = (await res.json()) as { docs?: AdminAreaSummary[] };
      const docs = json.docs ?? [];
      areasCache = { data: docs, expiresAt: Date.now() + CACHE_TTL_MS };
      return docs;
    })
    .finally(() => {
      areasInflight = null;
    });

  return areasInflight;
}
