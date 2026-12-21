"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useMemo, useRef } from "react";
import { Circle, MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import { MAX_MAP_ZOOM, OSM_ATTRIBUTION } from "@/components/map-types";
import { OSM_TILE_URL, TOWN } from "@/lib/config";
import { DUPLICATE_RADIUS_M } from "@/lib/constants";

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

function ZoomButtons() {
  const map = useMap();
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (wrapRef.current) {
      L.DomEvent.disableClickPropagation(wrapRef.current);
      L.DomEvent.disableScrollPropagation(wrapRef.current);
    }
  }, []);

  return (
    <div ref={wrapRef} className="cf-map-zoom">
      <button
        type="button"
        className="cf-map-zoom__btn"
        aria-label="Zoom in"
        onClick={() => map.zoomIn()}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" width={18} height={18} aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>
      <button
        type="button"
        className="cf-map-zoom__btn"
        aria-label="Zoom out"
        onClick={() => map.zoomOut()}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" width={18} height={18} aria-hidden="true">
          <path d="M5 12h14" />
        </svg>
      </button>
    </div>
  );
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
    <div className="cf-map-frame">
      <MapContainer
        center={center}
        zoom={hasPoint ? 16 : 14}
        maxZoom={MAX_MAP_ZOOM}
        attributionControl
        zoomControl={false}
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer url={OSM_TILE_URL} attribution={OSM_ATTRIBUTION} maxZoom={MAX_MAP_ZOOM} />
        <ZoomButtons />
        <PickerEvents latitude={latitude} longitude={longitude} onPick={onPick} />
        {hasPoint && (
          <>
            <Circle
              center={[latitude, longitude]}
              radius={DUPLICATE_RADIUS_M}
              pathOptions={{
                color: "#14304f",
                weight: 2,
                dashArray: "6 6",
                fillColor: "#f4a300",
                fillOpacity: 0.14,
              }}
            />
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
          </>
        )}
      </MapContainer>
    </div>
  );
}
