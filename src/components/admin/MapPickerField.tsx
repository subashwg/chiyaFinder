"use client";

import { useDocumentInfo, useField } from "@payloadcms/ui";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { UIFieldClientComponent } from "payload";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DUPLICATE_RADIUS_M, NEPAL_BOUNDS } from "@/lib/constants";
import { haversineM } from "@/lib/geo";
import { findNearbyShopsWithinRadius, type NearbyShopMatch } from "@/lib/shop-validators";

const LeafletPickerInner = dynamic(() => import("./LeafletPickerInner"), {
  ssr: false,
  loading: () => (
    <div className="cf-map-frame cf-map-frame--loading">
      Loading map picker...
    </div>
  ),
});

interface ExistingShopDoc {
  id: string | number;
  name?: string;
  latitude?: number;
  longitude?: number;
  area?: number | string | { id?: number | string; name?: string } | null;
  permanentlyClosed?: boolean;
  _status?: string;
}

interface AreaDoc {
  id: string | number;
  name: string;
}

export const MapPickerField: UIFieldClientComponent = () => {
  const { id } = useDocumentInfo();
  const { value: latValue, setValue: setLat } = useField<number>({ path: "latitude" });
  const { value: lngValue, setValue: setLng } = useField<number>({ path: "longitude" });
  const { value: areaValue, setValue: setArea } = useField<number | string | null>({ path: "area" });

  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [shops, setShops] = useState<ExistingShopDoc[]>([]);
  const [areas, setAreas] = useState<AreaDoc[]>([]);

  const latitude = typeof latValue === "number" && Number.isFinite(latValue) ? latValue : null;
  const longitude = typeof lngValue === "number" && Number.isFinite(lngValue) ? lngValue : null;

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetch("/api/shops?limit=500&depth=0", { signal: controller.signal }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/areas?limit=200&depth=0", { signal: controller.signal }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([shopsJson, areasJson]) => {
        if (shopsJson?.docs) setShops(shopsJson.docs as ExistingShopDoc[]);
        if (areasJson?.docs) setAreas(areasJson.docs as AreaDoc[]);
      })
      .catch(() => {
        // Non-blocking: server validation still enforces duplicate rules on save.
      });
    return () => controller.abort();
  }, []);

  const handlePick = useCallback(
    (lat: number, lng: number) => {
      setLat(lat);
      setLng(lng);
      setGeoStatus(null);
    },
    [setLat, setLng],
  );

  const handleUseMyLocation = () => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGeoStatus("Your browser does not support location access. Click the map or type coordinates below.");
      return;
    }
    setLocating(true);
    setGeoStatus(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const lat = Math.round(pos.coords.latitude * 1_000_000) / 1_000_000;
        const lng = Math.round(pos.coords.longitude * 1_000_000) / 1_000_000;
        if (
          lat < NEPAL_BOUNDS.latMin ||
          lat > NEPAL_BOUNDS.latMax ||
          lng < NEPAL_BOUNDS.lngMin ||
          lng > NEPAL_BOUNDS.lngMax
        ) {
          setGeoStatus("Your current location is outside Nepal (lat 26–31, lng 80–89). Move the pin on the map instead.");
          return;
        }
        handlePick(lat, lng);
        setGeoStatus("Location updated from your device.");
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoStatus("Location permission was denied. Allow access in your browser or place the pin manually.");
        } else {
          setGeoStatus("Could not read your current location right now. Click the map or enter coordinates below.");
        }
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  const nearbyShops: NearbyShopMatch[] = useMemo(() => {
    if (latitude === null || longitude === null) return [];
    const activeCandidates = shops
      .filter(
        (s) =>
          s._status === "published" &&
          s.permanentlyClosed !== true &&
          typeof s.name === "string" &&
          typeof s.latitude === "number" &&
          typeof s.longitude === "number",
      )
      .map((s) => ({
        id: s.id,
        name: s.name as string,
        latitude: s.latitude as number,
        longitude: s.longitude as number,
      }));
    return findNearbyShopsWithinRadius({ id: id ?? null, latitude, longitude }, activeCandidates, DUPLICATE_RADIUS_M);
  }, [id, latitude, longitude, shops]);

  const suggestedArea = useMemo(() => {
    if (latitude === null || longitude === null || areas.length === 0) return null;
    const areaMap = new Map(areas.map((a) => [String(a.id), a]));
    const buckets = new Map<string, { sumLat: number; sumLng: number; count: number }>();

    for (const s of shops) {
      if (typeof s.latitude !== "number" || typeof s.longitude !== "number" || !s.area) continue;
      const areaId =
        typeof s.area === "object" && s.area !== null ? String(s.area.id ?? "") : String(s.area);
      if (!areaId || !areaMap.has(areaId)) continue;
      const b = buckets.get(areaId) ?? { sumLat: 0, sumLng: 0, count: 0 };
      b.sumLat += s.latitude;
      b.sumLng += s.longitude;
      b.count += 1;
      buckets.set(areaId, b);
    }

    let best: { id: string | number; name: string; dist: number } | null = null;
    for (const [areaId, b] of buckets.entries()) {
      const avgLat = b.sumLat / b.count;
      const avgLng = b.sumLng / b.count;
      const dist = haversineM({ lat: latitude, lng: longitude }, { lat: avgLat, lng: avgLng });
      const areaDoc = areaMap.get(areaId);
      if (!areaDoc) continue;
      if (!best || dist < best.dist) {
        best = { id: areaDoc.id, name: areaDoc.name, dist };
      }
    }
    return best;
  }, [areas, latitude, longitude, shops]);

  const currentAreaId =
    typeof areaValue === "object" && areaValue !== null
      ? String((areaValue as { id?: unknown }).id ?? "")
      : areaValue !== null && areaValue !== undefined
        ? String(areaValue)
        : "";

  return (
    <div className="field-type cf-map-picker-wrap" data-testid="admin-map-picker">
      <div className="cf-map-picker__header">
        <div>
          <span className="cf-field-title">Pin location on map</span>
          <p className="cf-field-hint">
            Click anywhere on the map or drag the pin. The dashed circle shows the 50 m duplicate check radius.
          </p>
        </div>
        <button
          type="button"
          className="cf-btn cf-btn--primary cf-loc-btn"
          onClick={handleUseMyLocation}
          disabled={locating}
        >
          <span className="cf-only-desktop">{locating ? "Finding location..." : "Use my location"}</span>
          <span className="cf-only-mobile">
            {locating ? "Finding location..." : "I'm at the shop, use my location"}
          </span>
        </button>
      </div>

      {geoStatus && (
        <p className="cf-inline-alert cf-inline-alert--info" role="status" aria-live="polite">
          {geoStatus}
        </p>
      )}

      <LeafletPickerInner latitude={latitude} longitude={longitude} onPick={handlePick} />

      {suggestedArea && String(suggestedArea.id) !== currentAreaId && (
        <div className="cf-area-suggestion">
          <span>
            Suggested area near pin: <strong>{suggestedArea.name}</strong>
          </span>
          <button
            type="button"
            className="cf-btn cf-btn--outline cf-btn--sm"
            onClick={() => setArea(suggestedArea.id)}
          >
            Use {suggestedArea.name}
          </button>
        </div>
      )}

      {nearbyShops.length > 0 && (
        <div className="cf-nearby-warning" role="alert" data-testid="nearby-shops-warning">
          <p className="cf-nearby-warning__title">
            {nearbyShops.length} {nearbyShops.length === 1 ? "shop is" : "shops are"} already within 50 m
          </p>
          <ul className="cf-nearby-warning__list">
            {nearbyShops.map((match) => (
              <li key={String(match.id)}>
                <span>
                  {match.name} ({match.distanceM} m away)
                </span>
                <Link href={`/admin/collections/shops/${match.id}`} className="cf-link-inline">
                  Open it
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
