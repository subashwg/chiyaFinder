import { describe, expect, it } from "vitest";
import { makeProjection } from "@/lib/projection";

const view = { width: 800, height: 600, padTop: 50, padBottom: 50, padX: 50 };

describe("makeProjection", () => {
  it("puts the middle of the points in the middle of the visible area", () => {
    const a = { lat: 27.71, lng: 85.31 };
    const b = { lat: 27.73, lng: 85.33 };
    const { project } = makeProjection([a, b], view);
    const mid = project({ lat: 27.72, lng: 85.32 });
    expect(mid.x).toBeCloseTo(400, 0);
    expect(mid.y).toBeCloseTo(300, 0);
  });

  it("draws north above south and east right of west", () => {
    const south = { lat: 27.7, lng: 85.3 };
    const north = { lat: 27.72, lng: 85.32 };
    const { project } = makeProjection([south, north], view);
    expect(project(north).y).toBeLessThan(project(south).y);
    expect(project(north).x).toBeGreaterThan(project(south).x);
  });

  it("keeps every point inside the padding", () => {
    const pts = [
      { lat: 27.7, lng: 85.3 },
      { lat: 27.75, lng: 85.36 },
      { lat: 27.71, lng: 85.35 },
    ];
    const { project } = makeProjection(pts, view);
    for (const p of pts) {
      const { x, y } = project(p);
      expect(x).toBeGreaterThanOrEqual(50 - 0.5);
      expect(x).toBeLessThanOrEqual(750 + 0.5);
      expect(y).toBeGreaterThanOrEqual(50 - 0.5);
      expect(y).toBeLessThanOrEqual(550 + 0.5);
    }
  });

  it("does not zoom in absurdly for a single point", () => {
    const { metresPerPixel } = makeProjection([{ lat: 27.7, lng: 85.3 }], view);
    // 250 m must span no more than the smaller half-dimension (250 px), so at least 1 m per pixel.
    expect(metresPerPixel).toBeGreaterThanOrEqual(1);
  });

  it("leaves room for a bottom sheet", () => {
    const sheet = { ...view, padBottom: 300 };
    const pts = [
      { lat: 27.7, lng: 85.3 },
      { lat: 27.72, lng: 85.32 },
    ];
    const { project } = makeProjection(pts, sheet);
    expect(project(pts[0]!).y).toBeLessThanOrEqual(600 - 300 + 0.5);
  });
});
