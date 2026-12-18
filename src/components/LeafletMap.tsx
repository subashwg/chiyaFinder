"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Circle, MapContainer, Marker, TileLayer, useMap } from "react-leaflet";
import { OSM_TILE_URL } from "@/lib/config";
import { formatDistance } from "@/lib/geo";
import type { LatLng, Place } from "@/lib/schemas";
import { MAX_MAP_ZOOM, OSM_ATTRIBUTION, mapFitPoints, type MapProps } from "./map-types";
import { TeaPin } from "./TeaPin";

const TILE_FAILURE_THRESHOLD = 4;

/** Moves the camera: fit all results when fitKey changes, pan to the selected shop. */
function Camera({ places, origin, fallbackCenter, selectedId, fitKey }: MapProps) {
  const map = useMap();

  useEffect(() => {
    const points = mapFitPoints(places, origin);
    if (points.length === 0) {
      map.setView([fallbackCenter.lat, fallbackCenter.lng], 14, { animate: false });
      return;
    }
    if (points.length === 1) {
      map.setView(points[0]!, 16, { animate: false });
      return;
    }
    const bounds = L.latLngBounds(points);
    const mobile = window.innerWidth < 768;
    // On phones the floating header covers the top and the bottom sheet covers the lower map.
    map.fitBounds(bounds, {
      paddingTopLeft: mobile ? [24, 150] : [64, 64],
      paddingBottomRight: mobile ? [24, Math.round(window.innerHeight * 0.36)] : [64, 64],
      maxZoom: 17,
      animate: false,
    });
    // Re-fit only when the result set changes, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, fitKey]);

  useEffect(() => {
    if (!selectedId) return;
    const place = places.find((p) => p.id === selectedId);
    if (place) map.panTo([place.lat, place.lng]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, selectedId]);

  return null;
}

function ShopMarker({ place, selected, onSelect }: { place: Place; selected: boolean; onSelect: (id: string) => void }) {
  const [container] = useState(() => document.createElement("div"));
  const icon = useMemo(
    () =>
      L.divIcon({
        html: container,
        className: "chiya-leaflet-pin",
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      }),
    [container],
  );

  const label = place.distanceM !== null ? `${place.name}, ${formatDistance(place.distanceM).text} away` : place.name;

  return (
    <>
      <Marker
        position={[place.lat, place.lng]}
        icon={icon}
        zIndexOffset={selected ? 1000 : 100}
        keyboard={false}
      />
      {createPortal(
        <button
          type="button"
          data-testid="map-pin"
          data-selected={selected}
          aria-pressed={selected}
          aria-label={label}
          onClick={(e) => {
            e.stopPropagation();
            onSelect(place.id);
          }}
          className="relative -translate-x-1/2 -translate-y-full cursor-pointer"
        >
          <TeaPin selected={selected} label={place.name} />
        </button>,
        container,
      )}
    </>
  );
}

function UserMarker({ origin }: { origin: LatLng }) {
  const [container] = useState(() => document.createElement("div"));
  const icon = useMemo(
    () =>
      L.divIcon({
        html: container,
        className: "chiya-leaflet-user",
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      }),
    [container],
  );

  return (
    <>
      <Marker position={[origin.lat, origin.lng]} icon={icon} zIndexOffset={500} interactive={false} keyboard={false} />
      {createPortal(
        <span
          role="img"
          aria-label="Your location"
          className="block h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-chalk bg-ink shadow-[0_0_0_6px_rgb(20_48_79/0.2)]"
        />,
        container,
      )}
    </>
  );
}

export default function LeafletMap(props: MapProps & { onFail: () => void }) {
  const { places, origin, fallbackCenter, radiusM, selectedId, onSelect, onFail } = props;
  const loadedOnceRef = useRef(false);
  const errorCountRef = useRef(0);
  const failedRef = useRef(false);
  const initialCenter = origin ?? fallbackCenter;

  const tileHandlers = useMemo(
    () => ({
      tileload: () => {
        loadedOnceRef.current = true;
        errorCountRef.current = 0;
      },
      tileerror: () => {
        errorCountRef.current += 1;
        if (!loadedOnceRef.current && !failedRef.current && errorCountRef.current >= TILE_FAILURE_THRESHOLD) {
          failedRef.current = true;
          // Defer unmount so Leaflet finishes its current tile/animation tick cleanly.
          setTimeout(onFail, 0);
        }
      },
    }),
    [onFail],
  );

  return (
    <div
      className="relative isolate h-full w-full max-md:[&_.leaflet-bottom]:bottom-[30dvh] max-md:[&_.leaflet-top]:top-36"
      data-testid="leaflet-map"
    >
      <MapContainer
        center={[initialCenter.lat, initialCenter.lng]}
        zoom={15}
        maxZoom={MAX_MAP_ZOOM}
        attributionControl
        zoomControl
        className="h-full w-full bg-ground font-body"
      >
        <TileLayer
          url={OSM_TILE_URL}
          attribution={OSM_ATTRIBUTION}
          maxZoom={MAX_MAP_ZOOM}
          eventHandlers={tileHandlers}
        />
        <Camera {...props} />
        {origin && radiusM !== null && (
          <Circle
            center={[origin.lat, origin.lng]}
            radius={radiusM}
            pathOptions={{
              color: "#14304f",
              opacity: 0.55,
              weight: 2,
              dashArray: "6 6",
              fillColor: "#f7f9f8",
              fillOpacity: 0.35,
            }}
            interactive={false}
          />
        )}
        {places.map((place) => (
          <ShopMarker key={place.id} place={place} selected={place.id === selectedId} onSelect={onSelect} />
        ))}
        {origin && <UserMarker origin={origin} />}
      </MapContainer>
    </div>
  );
}
