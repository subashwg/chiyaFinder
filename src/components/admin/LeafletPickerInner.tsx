"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useMemo } from "react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import { MAX_MAP_ZOOM, OSM_ATTRIBUTION } from "@/components/map-types";
import { OSM_TILE_URL, TOWN } from "@/lib/config";

interface LeafletPickerInnerProps {
  latitude: number | null;
  longitude: number | null;
  onPick: (lat: number, lng: number) => void;
}

const round6 = (n: number) => Math.round(n * 1_000_000) / 1_000_000;

function PickerEvents({
  latitude,
  longitude,
  onPick,
}: {
  latitude: number | null;
  longitude: number | null;
  onPick: (lat: number, lng: number) => void;
}) {
  const map = useMap();

  useMapEvents({
    click(e) {
      onPick(round6(e.latlng.lat), round6(e.latlng.lng));
    },
  });

  useEffect(() => {
    if (latitude !== null && longitude !== null && Number.isFinite(latitude) && Number.isFinite(longitude)) {
      map.panTo([latitude, longitude]);
    }
  }, [map, latitude, longitude]);

  return null;
}

export default function LeafletPickerInner({ latitude, longitude, onPick }: LeafletPickerInnerProps) {
  const hasPoint =
    typeof latitude === "number" &&
    Number.isFinite(latitude) &&
    typeof longitude === "number" &&
    Number.isFinite(longitude);

  const center: [number, number] = hasPoint ? [latitude, longitude] : [TOWN.lat, TOWN.lng];

  const pinIcon = useMemo(
    () =>
      L.divIcon({
        className: "chiya-admin-pin",
        html: `<span style="display:block;width:24px;height:24px;border-radius:9999px;background:#f4a300;border:3px solid #14304f;box-shadow:0 2px 6px rgba(0,0,0,0.35);transform:translate(-50%,-50%);"></span>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      }),
    [],
  );

  return (
    <div style={{ height: 300, width: "100%", borderRadius: 6, overflow: "hidden", border: "1px solid var(--theme-elevation-200)" }}>
      <MapContainer
        center={center}
        zoom={hasPoint ? 16 : 14}
        maxZoom={MAX_MAP_ZOOM}
        attributionControl
        zoomControl
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer url={OSM_TILE_URL} attribution={OSM_ATTRIBUTION} maxZoom={MAX_MAP_ZOOM} />
        <PickerEvents latitude={latitude} longitude={longitude} onPick={onPick} />
        {hasPoint && (
          <Marker
            position={[latitude, longitude]}
            icon={pinIcon}
            draggable
            eventHandlers={{
              dragend(e) {
                const pos = (e.target as L.Marker).getLatLng();
                onPick(round6(pos.lat), round6(pos.lng));
              },
            }}
          />
        )}
      </MapContainer>
    </div>
  );
}
