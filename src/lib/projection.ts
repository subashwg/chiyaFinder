import type { LatLng } from "./schemas";

export interface ViewBox {
  width: number;
  height: number;
  /** Space kept clear on each side (for the floating header and the bottom sheet). */
  padTop: number;
  padBottom: number;
  padX: number;
}

export interface Projection {
  /** Pixel position of a coordinate inside the view. North is up. */
  project: (p: LatLng) => { x: number; y: number };
  /** Ground distance covered by one pixel, in metres. */
  metresPerPixel: number;
}

const M_PER_DEG_LAT = 110_540;
const M_PER_DEG_LNG_AT_EQUATOR = 111_320;

/**
 * Fits points into a view with a simple local flat projection. Good for the few kilometres
 * a tea-shop search covers. `minHalfSpanM` stops a single nearby point from zooming in absurdly.
 */
export function makeProjection(points: readonly LatLng[], view: ViewBox, minHalfSpanM = 250): Projection {
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const center: LatLng =
    points.length === 0
      ? { lat: 0, lng: 0 }
      : { lat: (Math.min(...lats) + Math.max(...lats)) / 2, lng: (Math.min(...lngs) + Math.max(...lngs)) / 2 };

  const mPerLng = M_PER_DEG_LNG_AT_EQUATOR * Math.cos((center.lat * Math.PI) / 180);
  const offset = (p: LatLng) => ({ dx: (p.lng - center.lng) * mPerLng, dy: (p.lat - center.lat) * M_PER_DEG_LAT });

  const halfW = Math.max(1, (view.width - view.padX * 2) / 2);
  const halfH = Math.max(1, (view.height - view.padTop - view.padBottom) / 2);

  let maxDx = 0;
  let maxDy = 0;
  for (const p of points) {
    const { dx, dy } = offset(p);
    maxDx = Math.max(maxDx, Math.abs(dx));
    maxDy = Math.max(maxDy, Math.abs(dy));
  }

  const metresPerPixel = Math.max(maxDx / halfW, maxDy / halfH, minHalfSpanM / Math.min(halfW, halfH));
  const cx = view.width / 2;
  const cy = view.padTop + halfH;

  return {
    metresPerPixel,
    project: (p) => {
      const { dx, dy } = offset(p);
      return { x: cx + dx / metresPerPixel, y: cy - dy / metresPerPixel };
    },
  };
}
