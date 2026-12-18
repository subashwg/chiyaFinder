"use client";

import dynamic from "next/dynamic";
import { useCallback, useState } from "react";
import type { MapProps } from "./map-types";
import { SchematicMap } from "./SchematicMap";

// Leaflet touches window/DOM, so it loads only in the browser.
const LeafletMap = dynamic(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-ground" aria-hidden="true" />,
});

export function MapView(props: MapProps) {
  const [failed, setFailed] = useState(false);
  const onFail = useCallback(() => setFailed(true), []);

  if (failed) {
    return <SchematicMap {...props} notice="Map tiles could not load, so this is a simple map. The list and directions still work." />;
  }
  return <LeafletMap {...props} onFail={onFail} />;
}
