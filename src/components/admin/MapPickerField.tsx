"use client";

import { useField } from "@payloadcms/ui";
import dynamic from "next/dynamic";
import type { UIFieldClientComponent } from "payload";
import { useCallback } from "react";

const LeafletPickerInner = dynamic(() => import("./LeafletPickerInner"), {
  ssr: false,
  loading: () => (
    <div
      style={{
        height: 300,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        border: "1px solid var(--theme-elevation-200)",
        borderRadius: 6,
        fontSize: 13,
      }}
    >
      Loading map picker...
    </div>
  ),
});

export const MapPickerField: UIFieldClientComponent = () => {
  const { value: latValue, setValue: setLat } = useField<number>({ path: "latitude" });
  const { value: lngValue, setValue: setLng } = useField<number>({ path: "longitude" });

  const latitude = typeof latValue === "number" && Number.isFinite(latValue) ? latValue : null;
  const longitude = typeof lngValue === "number" && Number.isFinite(lngValue) ? lngValue : null;

  const handlePick = useCallback(
    (lat: number, lng: number) => {
      setLat(lat);
      setLng(lng);
    },
    [setLat, setLng],
  );

  return (
    <div className="field-type" style={{ marginBottom: "1.25rem" }} data-testid="admin-map-picker">
      <div style={{ marginBottom: "0.4rem", fontWeight: 600, fontSize: "13px" }}>Pin location on map</div>
      <LeafletPickerInner latitude={latitude} longitude={longitude} onPick={handlePick} />
      <p style={{ marginTop: "0.4rem", fontSize: "12px", color: "var(--theme-elevation-500)" }}>
        Click anywhere on the map or drag the marker to set coordinates. You can also type latitude and longitude directly below.
      </p>
    </div>
  );
};
