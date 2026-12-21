"use client";

import { useAllFormFields, useDocumentInfo } from "@payloadcms/ui";
import type { UIFieldClientComponent } from "payload";
import { useEffect, useMemo, useState } from "react";
import { CheckSvg } from "./AdminIcons";
import { computeLiveCompleteness, extractLiveShopValues, switchToShopTab } from "./shopFormData";

function formatShortDate(iso: unknown): string {
  if (typeof iso !== "string") return "Not saved yet";
  try {
    return new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "Saved";
  }
}

function readPersonLabel(val: unknown): string {
  if (!val) return "Not recorded yet";
  if (typeof val === "object" && val !== null) {
    const o = val as { name?: unknown; email?: unknown; id?: unknown };
    if (typeof o.name === "string" && o.name.trim()) return o.name;
    if (typeof o.email === "string" && o.email.trim()) return o.email;
    if (o.id !== undefined) return `Staff #${String(o.id)}`;
  }
  return `Staff #${String(val)}`;
}

export const ShopSidebarCards: UIFieldClientComponent = () => {
  const [fields] = useAllFormFields();
  const { savedDocumentData } = useDocumentInfo();
  const [fetchedArea, setFetchedArea] = useState<{ id: string; name: string } | null>(null);

  const liveValues = useMemo(
    () => extractLiveShopValues(fields, (savedDocumentData ?? null) as Record<string, unknown> | null),
    [fields, savedDocumentData],
  );
  const comp = useMemo(() => computeLiveCompleteness(liveValues), [liveValues]);

  const areaVal = liveValues.area;
  const inlineAreaName =
    areaVal && typeof areaVal === "object" && typeof (areaVal as { name?: unknown }).name === "string"
      ? (areaVal as { name: string }).name
      : null;
  const areaId =
    areaVal && typeof areaVal === "object" && "id" in areaVal
      ? String((areaVal as { id?: unknown }).id ?? "")
      : areaVal !== null && areaVal !== undefined
        ? String(areaVal)
        : "";

  // Resolve area name when form stores only the numeric area ID.
  useEffect(() => {
    if (inlineAreaName || !areaId) return;
    const controller = new AbortController();
    fetch(`/api/areas/${areaId}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((doc: { name?: string } | null) => {
        if (doc?.name) setFetchedArea({ id: areaId, name: doc.name });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [areaId, inlineAreaName]);

  const areaName = inlineAreaName ?? (fetchedArea?.id === areaId ? fetchedArea.name : "");

  const hoursCheck = comp.checks.find((c) => c.key === "openingHours");
  const typeLabel = liveValues.type === "cafe" ? "Cafe" : "Tea shop";

  return (
    <div className="cf-sidebar-stack" data-testid="shop-sidebar-cards">
      {/* 1. Ready for the app checklist */}
      <section className="cf-card cf-side-card" aria-label="Ready for the app">
        <div className="cf-side-card__head">
          <h3 className="cf-side-card__title">Ready for the app</h3>
          {comp.permanentlyClosed ? (
            <span className="cf-status cf-status--closed">
              <span className="cf-status__dot" aria-hidden="true" />
              <span>Closed</span>
            </span>
          ) : (
            <span className="cf-plate-badge">{comp.plate}</span>
          )}
        </div>
        <p className="cf-side-card__note">You can publish at any time.</p>
        <ul className="cf-checklist">
          {comp.checks.map((item) => (
            <li key={item.key} className={`cf-checklist__item${item.passed ? " is-done" : ""}`}>
              {item.passed ? (
                <span className="cf-checklist__row">
                  <span className="cf-checklist__mark cf-checklist__mark--ok" aria-hidden="true">
                    <CheckSvg />
                  </span>
                  <span>{item.label}</span>
                  <span className="sr-only">done</span>
                </span>
              ) : (
                <button
                  type="button"
                  className="cf-checklist__jump"
                  onClick={() => switchToShopTab(item.tab)}
                >
                  <span className="cf-checklist__mark cf-checklist__mark--todo" aria-hidden="true" />
                  <span>Add {item.label.toLowerCase()}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      {/* 2. How it looks in the app */}
      <section className="cf-card cf-side-card" aria-label="How it looks in the app">
        <h3 className="cf-side-card__title">How it looks in the app</h3>
        <div className="cf-app-preview">
          <div className="cf-app-preview__plate">120 m</div>
          <div className="cf-app-preview__body">
            <div className="cf-app-preview__name">{liveValues.name.trim() || "Untitled tea shop"}</div>
            <div className="cf-app-preview__meta">
              {areaName || "No area"} · {typeLabel}
            </div>
            <div className={`cf-app-preview__hours${hoursCheck?.passed ? "" : " is-missing"}`}>
              {liveValues.permanentlyClosed
                ? "Shown as closed, never in Open now"
                : hoursCheck?.passed
                  ? "Opening hours ready"
                  : "Opening hours missing"}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Community */}
      <section className="cf-card cf-side-card" aria-label="Community">
        <h3 className="cf-side-card__title">Community</h3>
        {liveValues.ratingCount > 0 && liveValues.ratingAverage !== null ? (
          <p className="cf-side-card__meta">
            Average rating: <strong>{liveValues.ratingAverage.toFixed(1)}</strong> ({liveValues.ratingCount}{" "}
            {liveValues.ratingCount === 1 ? "review" : "reviews"})
          </p>
        ) : (
          <p className="cf-side-card__note">Filled by reviews when customer accounts launch in the next phase.</p>
        )}
      </section>

      {/* 4. Record */}
      <section className="cf-card cf-side-card" aria-label="Record">
        <h3 className="cf-side-card__title">Record</h3>
        <dl className="cf-record-list">
          <div>
            <dt>Created by</dt>
            <dd>{readPersonLabel(liveValues.createdBy)}</dd>
          </div>
          <div>
            <dt>Updated by</dt>
            <dd>{readPersonLabel(liveValues.updatedBy)}</dd>
          </div>
          <div>
            <dt>Last saved</dt>
            <dd>{formatShortDate(savedDocumentData?.updatedAt)}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
};
