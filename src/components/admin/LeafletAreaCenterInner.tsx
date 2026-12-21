"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useMemo } from "react";
import { CircleMarker, MapContainer, Marker, TileLayer, Tooltip } from "react-leaflet";
import { MAX_MAP_ZOOM, OSM_ATTRIBUTION } from "@/components/map-types";
import { OSM_TILE_URL } from "@/lib/config";

interface AreaShopPoint {
  id: string | number;
  name: string;
  latitude: number;
  longitude: number;
}

interface LeafletAreaCenterInnerProps {
  centerLat: number;
  centerLng: number;
  areaName: string;
  shops: AreaShopPoint[];
}

export default function LeafletAreaCenterInner({
  centerLat,
  centerLng,
  areaName,
  shops,
}: LeafletAreaCenterInnerProps) {
  const centerIcon = useMemo(
    () =>
      L.divIcon({
        className: "chiya-area-center-pin",
        html: `<span style="display:block;width:20px;height:20px;border-radius:9999px;background:#f4a300;border:3px solid #14304f;transform:translate(-50%,-50%);"></span>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      }),
    [],
  );

  return (
    <div className="cf-map-frame cf-map-frame--compact">
      <MapContainer
        key={`${centerLat.toFixed(5)}-${centerLng.toFixed(5)}`}
        center={[centerLat, centerLng]}
        zoom={shops.length > 0 ? 15 : 13}
        maxZoom={MAX_MAP_ZOOM}
        attributionControl
        zoomControl
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer url={OSM_TILE_URL} attribution={OSM_ATTRIBUTION} maxZoom={MAX_MAP_ZOOM} />
        <Marker position={[centerLat, centerLng]} icon={centerIcon}>
          <Tooltip>{areaName ? `${areaName} centre` : "Area centre"}</Tooltip>
        </Marker>
        {shops.map((s) => (
          <CircleMarker
            key={String(s.id)}
            center={[s.latitude, s.longitude]}
            radius={6}
            pathOptions={{ color: "#14304f", weight: 2, fillColor: "#1e6b3a", fillOpacity: 0.9 }}
          >
            <Tooltip>{s.name}</Tooltip>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}
