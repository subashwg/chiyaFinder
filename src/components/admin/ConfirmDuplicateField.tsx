"use client";

import { CheckboxField, useDocumentInfo, useField } from "@payloadcms/ui";
import type { CheckboxFieldClientComponent } from "payload";
import { useEffect, useState } from "react";
import { findNearbyDuplicate } from "@/lib/shop-validators";

export const ConfirmDuplicateField: CheckboxFieldClientComponent = (props) => {
  const { path, field } = props;
  const { id } = useDocumentInfo();
  const { value: checked, showError } = useField<boolean>({ path });
  const { value: name } = useField<string>({ path: "name" });
  const { value: lat } = useField<number>({ path: "latitude" });
  const { value: lng } = useField<number>({ path: "longitude" });
  const [duplicateName, setDuplicateName] = useState<string | null>(null);

  useEffect(() => {
    if (typeof name !== "string" || !name.trim() || typeof lat !== "number" || typeof lng !== "number") {
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/shops?limit=200&depth=0", { signal: controller.signal });
        if (!res.ok) return;
        const data = (await res.json()) as {
          docs?: Array<{ id: string | number; name?: string; latitude?: number; longitude?: number }>;
        };
        const candidates = (data.docs ?? [])
          .filter((d) => typeof d.name === "string" && typeof d.latitude === "number" && typeof d.longitude === "number")
          .map((d) => ({
            id: d.id,
            name: d.name as string,
            latitude: d.latitude as number,
            longitude: d.longitude as number,
          }));
        const match = findNearbyDuplicate({ id: id ?? null, name, latitude: lat, longitude: lng }, candidates);
        setDuplicateName(match ? match.name : null);
      } catch {
        // Ignore aborted or transient fetch errors; server-side duplicate guard still enforces on save.
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [id, name, lat, lng]);

  const hasValidInputs = typeof name === "string" && name.trim().length > 0 && typeof lat === "number" && typeof lng === "number";
  const visible = Boolean(checked) || Boolean(showError) || (hasValidInputs && duplicateName !== null);
  if (!visible) return null;

  return (
    <div style={{ marginTop: "0.75rem" }}>
      {duplicateName && (
        <p style={{ marginBottom: "0.35rem", fontSize: "12px", color: "var(--theme-error-500)", fontWeight: 600 }}>
          Warning: &ldquo;{duplicateName}&rdquo; is already saved within 50 m.
        </p>
      )}
      <CheckboxField {...props} field={field} path={path} />
    </div>
  );
};
