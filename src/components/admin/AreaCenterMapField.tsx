"use client";

import { useDocumentInfo, useField } from "@payloadcms/ui";
import dynamic from "next/dynamic";
import type { UIFieldClientComponent } from "payload";
import { useEffect, useMemo, useState } from "react";
import { TOWN } from "@/lib/config";

const LeafletAreaCenterInner = dynamic(() => import("./LeafletAreaCenterInner"), {
  ssr: false,
  loading: () => <div className="cf-map-frame cf-map-frame--compact cf-map-frame--loading">Loading area map...</div>,
});

interface AreaShopPoint {
  id: string | number;
  name: string;
  latitude: number;
  longitude: number;
}

export const AreaCenterMapField: UIFieldClientComponent = () => {
  const { id } = useDocumentInfo();
  const { value: nameValue } = useField<string>({ path: "name" });
  const [shops, setShops] = useState<AreaShopPoint[]>([]);

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    fetch(`/api/shops?where[area][equals]=${id}&limit=200&depth=0`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { docs?: Array<{ id: string | number; name?: string; latitude?: number; longitude?: number }> } | null) => {
        const pts = (json?.docs ?? [])
          .filter((d) => typeof d.latitude === "number" && typeof d.longitude === "number")
          .map((d) => ({
            id: d.id,
            name: d.name || "Shop",
            latitude: d.latitude as number,
            longitude: d.longitude as number,
          }));
        setShops(pts);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [id]);

  const { centerLat, centerLng } = useMemo(() => {
    if (shops.length === 0) return { centerLat: TOWN.lat, centerLng: TOWN.lng };
    const sumLat = shops.reduce((acc, s) => acc + s.latitude, 0);
    const sumLng = shops.reduce((acc, s) => acc + s.longitude, 0);
    return { centerLat: sumLat / shops.length, centerLng: sumLng / shops.length };
  }, [shops]);

  const areaName = typeof nameValue === "string" ? nameValue : "";

  return (
    <div className="field-type cf-area-map-wrap" data-testid="area-center-map">
      <div className="cf-field-title">Area centre</div>
      <p className="field-description" style={{ marginBottom: "8px" }}>
        {shops.length > 0
          ? `Showing ${shops.length} ${shops.length === 1 ? "shop" : "shops"} in ${areaName || "this area"} and their calculated centre (${centerLat.toFixed(4)}, ${centerLng.toFixed(4)}).`
          : `No shops assigned here yet. Showing ${TOWN.name} default centre (${TOWN.lat.toFixed(4)}, ${TOWN.lng.toFixed(4)}).`}
      </p>
      <LeafletAreaCenterInner centerLat={centerLat} centerLng={centerLng} areaName={areaName} shops={shops} />
    </div>
  );
};
