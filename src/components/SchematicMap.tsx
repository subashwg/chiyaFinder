"use client";

import { useMemo, useRef } from "react";
import { useElementSize } from "@/hooks/useEnvironment";
import { makeProjection } from "@/lib/projection";
import { formatDistance } from "@/lib/geo";
import type { MapProps } from "./map-types";
import { TeaPin } from "./TeaPin";

/**
 * A schematic map drawn with SVG. It stands in for Google Maps when there is no browser key
 * (demo mode) or when the key is rejected, so the list, selection and directions all keep working.
 */
export function SchematicMap({
  places,
  origin,
  fallbackCenter,
  radiusM,
  selectedId,
  onSelect,
  notice,
}: MapProps & { notice?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { width, height } = useElementSize(ref);

  const projection = useMemo(() => {
    const mobile = width < 768;
    const points = [...places, ...(origin ? [origin] : [])];
    return makeProjection(points.length ? points : [fallbackCenter], {
      width,
      height,
      padX: 48,
      // On phones the floating header covers the top and the bottom sheet covers the lower part.
      padTop: mobile ? 150 : 56,
      padBottom: mobile ? Math.round(height * 0.4) : 56,
    });
  }, [places, origin, fallbackCenter, width, height]);

  const user = origin && width > 0 ? projection.project(origin) : null;
  const ring = user && radiusM ? radiusM / projection.metresPerPixel : null;
  const ordered = [...places].sort((a, b) => Number(a.id === selectedId) - Number(b.id === selectedId));

  return (
    <div ref={ref} className="relative h-full w-full overflow-hidden bg-ground" data-testid="schematic-map">
      <svg
        aria-hidden="true"
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid slice"
      >
        {/* River */}
        <path d="M-5 78 C 20 64, 38 86, 58 70 S 92 48, 106 54" fill="none" stroke="#bdd3e4" strokeWidth="5.5" strokeLinecap="round" />
        {/* Lanes */}
        <g fill="none" stroke="var(--color-chalk)" strokeLinecap="round">
          <path d="M-5 30 L 105 18" strokeWidth="2.4" />
          <path d="M12 -5 L 34 105" strokeWidth="2.2" />
          <path d="M-5 52 C 30 48, 60 56, 105 40" strokeWidth="1.8" />
          <path d="M64 -5 C 60 30, 74 60, 70 105" strokeWidth="2.6" />
          <path d="M84 -5 L 96 105" strokeWidth="1.4" />
          <path d="M-5 92 L 105 84" strokeWidth="1.4" />
          <path d="M40 8 L 52 52" strokeWidth="1.2" />
          <path d="M20 40 L 62 92" strokeWidth="1.2" />
        </g>
      </svg>

      {width > 0 && (
        <>
          {user && ring !== null && (
            <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full">
              <circle cx={user.x} cy={user.y} r={ring} fill="var(--color-chalk)" fillOpacity="0.45" stroke="var(--color-ink)" strokeOpacity="0.55" strokeWidth="2" strokeDasharray="6 6" />
            </svg>
          )}

          {ordered.map((place) => {
            const { x, y } = projection.project(place);
            const selected = place.id === selectedId;
            return (
              <button
                key={place.id}
                type="button"
                data-testid="map-pin"
                data-selected={selected}
                aria-pressed={selected}
                aria-label={place.distanceM !== null ? `${place.name}, ${formatDistance(place.distanceM).text} away` : place.name}
                onClick={() => onSelect(place.id)}
                style={{ left: x, top: y, zIndex: selected ? 20 : 10 }}
                className="absolute -translate-x-1/2 -translate-y-full cursor-pointer"
              >
                <TeaPin selected={selected} label={place.name} />
              </button>
            );
          })}

          {user && (
            <span
              role="img"
              aria-label="Your location"
              style={{ left: user.x, top: user.y, zIndex: 15 }}
              className="absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-chalk bg-ink shadow-[0_0_0_6px_rgb(20_48_79/0.2)]"
            />
          )}
        </>
      )}

      <p className="absolute bottom-3 right-3 hidden max-w-60 rounded-plate border-2 border-ink bg-chalk px-2.5 py-1.5 text-xs text-ink-soft md:block">
        {notice ?? "Simple fallback map. Street tiles load from OpenStreetMap when available."}
      </p>
    </div>
  );
}
