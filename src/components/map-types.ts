import type { LatLng, Place } from "@/lib/schemas";

export const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
export const MAX_MAP_ZOOM = 18;

export interface MapProps {
  places: Place[];
  /** Where the person is, or null when location is off. */
  origin: LatLng | null;
  /** Used when there is nothing else to centre on. */
  fallbackCenter: LatLng;
  /** Search radius to draw around the person, in nearby mode. */
  radiusM: number | null;
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Changes whenever the result set changes, so the map re-fits its view. */
  fitKey: string;
}

export function mapFitPoints(places: readonly Place[], origin: LatLng | null): [number, number][] {
  return [
    ...places.map((p): [number, number] => [p.lat, p.lng]),
    ...(origin ? [[origin.lat, origin.lng] as [number, number]] : []),
  ];
}
