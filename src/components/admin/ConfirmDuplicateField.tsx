"use client";

import { CheckboxField, useDocumentInfo, useField } from "@payloadcms/ui";
import type { CheckboxFieldClientComponent } from "payload";
import { useEffect, useState } from "react";
import { DUPLICATE_RADIUS_M } from "@/lib/constants";
import { findNearbyShopsWithinRadius } from "@/lib/shop-validators";

export const ConfirmDuplicateField: CheckboxFieldClientComponent = (props) => {
  const { path, field } = props;
  const { id } = useDocumentInfo();
  const { value: checked, showError } = useField<boolean>({ path });
  const { value: lat } = useField<number>({ path: "latitude" });
  const { value: lng } = useField<number>({ path: "longitude" });
  const [nearbyCount, setNearbyCount] = useState(0);

  useEffect(() => {
    if (typeof lat !== "number" || !Number.isFinite(lat) || typeof lng !== "number" || !Number.isFinite(lng)) {
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/shops?limit=500&depth=0", { signal: controller.signal });
        if (!res.ok) return;
        const data = (await res.json()) as {
          docs?: Array<{
            id: string | number;
            name?: string;
            latitude?: number;
            longitude?: number;
            permanentlyClosed?: boolean;
            _status?: string;
          }>;
        };
        const candidates = (data.docs ?? [])
          .filter(
            (d) =>
              d._status === "published" &&
              d.permanentlyClosed !== true &&
              typeof d.name === "string" &&
              typeof d.latitude === "number" &&
              typeof d.longitude === "number",
          )
          .map((d) => ({
            id: d.id,
            name: d.name as string,
            latitude: d.latitude as number,
            longitude: d.longitude as number,
          }));
        const matches = findNearbyShopsWithinRadius(
          { id: id ?? null, latitude: lat, longitude: lng },
          candidates,
          DUPLICATE_RADIUS_M,
        );
        setNearbyCount(matches.length);
      } catch {
        // Non-blocking: server validation enforces duplicate rules on publish/save.
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [id, lat, lng]);

  const visible = Boolean(checked) || Boolean(showError) || nearbyCount > 0;
  if (!visible) return null;

  return (
    <div className="cf-confirm-dup-wrap">
      <CheckboxField
        {...props}
        field={{
          ...field,
          label: "This is a different shop",
        }}
        path={path}
      />
    </div>
  );
};
