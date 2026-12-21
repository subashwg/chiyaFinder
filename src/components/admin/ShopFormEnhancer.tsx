"use client";

import {
  useAllFormFields,
  useConfig,
  useDocumentInfo,
  useForm,
  useLocale,
} from "@payloadcms/ui";
import { useSearchParams } from "next/navigation";
import type { UIFieldClientComponent } from "payload";
import { formatAdminURL } from "payload/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  computeLiveCompleteness,
  extractLiveShopValues,
  SHOP_STEP_KEYS,
  SHOP_STEP_NEXT_LABELS,
  type ShopStepKey,
  switchToShopTab,
} from "./shopFormData";

export const ShopFormEnhancer: UIFieldClientComponent = () => {
  const [fields, dispatchFields] = useAllFormFields();
  const { id, collectionSlug, savedDocumentData } = useDocumentInfo();
  const { submit } = useForm();
  const {
    config: {
      routes: { api },
    },
  } = useConfig();
  const { code: locale } = useLocale();
  const searchParams = useSearchParams();
  const appliedQueryRef = useRef(false);
  const [activeTabIndex, setActiveTabIndex] = useState(0);

  const liveValues = useMemo(
    () => extractLiveShopValues(fields, (savedDocumentData ?? null) as Record<string, unknown> | null),
    [fields, savedDocumentData],
  );
  const completeness = useMemo(() => computeLiveCompleteness(liveValues), [liveValues]);

  // Pre-fill ?type=cafe when creating from "Add a cafe" and switch to ?tab=<step> deep link.
  useEffect(() => {
    if (appliedQueryRef.current) return;
    appliedQueryRef.current = true;

    const requestedType = searchParams.get("type");
    if (!id && requestedType === "cafe") {
      dispatchFields({
        type: "UPDATE",
        path: "type",
        value: "cafe",
      });
    }

    const requestedTab = searchParams.get("tab") as ShopStepKey | null;
    if (requestedTab && SHOP_STEP_KEYS.includes(requestedTab)) {
      const idx = SHOP_STEP_KEYS.indexOf(requestedTab);
      requestAnimationFrame(() => {
        switchToShopTab(requestedTab);
        setActiveTabIndex(idx);
      });
    }
  }, [dispatchFields, id, searchParams]);

  // Sync active tab index + render completion checkmarks inside tab buttons.
  useEffect(() => {
    const syncTabs = () => {
      const buttons = document.querySelectorAll<HTMLButtonElement>(".tabs-field__tab-button");
      buttons.forEach((btn, idx) => {
        if (btn.classList.contains("tabs-field__tab-button--active")) {
          setActiveTabIndex(idx);
        }
        const key = SHOP_STEP_KEYS[idx];
        const isDone = key ? completeness.stepDone[key] : false;
        btn.setAttribute("data-step-done", isDone ? "true" : "false");

        let marker = btn.querySelector<HTMLSpanElement>(".cf-tab-done-mark");
        if (isDone) {
          if (!marker) {
            marker = document.createElement("span");
            marker.className = "cf-tab-done-mark";
            marker.innerHTML =
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" width="14" height="14" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg><span class="sr-only">done</span>';
            btn.appendChild(marker);
          }
        } else if (marker) {
          marker.remove();
        }
      });
    };

    syncTabs();
    const tabContainer = document.querySelector(".tabs-field__tabs");
    if (!tabContainer) return;

    const handleTabClick = () => requestAnimationFrame(syncTabs);
    tabContainer.addEventListener("click", handleTabClick);
    const observer = new MutationObserver(() => syncTabs());
    observer.observe(tabContainer, { attributes: true, subtree: true, attributeFilter: ["class"] });

    return () => {
      tabContainer.removeEventListener("click", handleTabClick);
      observer.disconnect();
    };
  }, [completeness]);

  // Listen to checklist tab-jump custom events.
  useEffect(() => {
    const onSwitch = (event: Event) => {
      const detail = (event as CustomEvent<{ tab?: ShopStepKey }>).detail;
      if (detail?.tab) {
        switchToShopTab(detail.tab);
      }
    };
    window.addEventListener("cf:switch-tab", onSwitch);
    const editRoot = document.querySelector(".collection-edit");
    if (editRoot && !document.querySelector("main, [role='main']")) {
      editRoot.setAttribute("role", "main");
    }
    const docHeader = document.querySelector(".doc-header");
    if (docHeader && !docHeader.closest("main, [role='main']")) {
      docHeader.setAttribute("role", "region");
      docHeader.setAttribute("aria-label", "Shop heading");
    }

    const patchA11y = () => {
      document.querySelectorAll<HTMLButtonElement>(".collection-edit .popup-button").forEach((btn) => {
        if (!btn.getAttribute("aria-label") && !btn.textContent?.trim()) {
          btn.setAttribute("aria-label", "Document actions");
        }
      });
      document
        .querySelectorAll<HTMLElement>(
          ".collection-edit .react-select [aria-hidden='true'][tabindex='0'], .collection-edit .react-select button[aria-hidden='true']",
        )
        .forEach((el) => {
          el.setAttribute("tabindex", "-1");
        });
      document.querySelectorAll<HTMLInputElement>(".collection-edit .react-select input.rs__input").forEach((inp) => {
        if (inp.getAttribute("aria-label") || inp.getAttribute("aria-labelledby")) return;
        const fieldWrap = inp.closest(".field-type");
        const label = fieldWrap?.querySelector("label.field-label, .field-label")?.textContent?.replace(/\*$/, "").trim();
        if (label) {
          inp.setAttribute("aria-label", label);
        }
      });
      document.querySelectorAll<HTMLElement>(".collection-edit h3.array-field__title").forEach((h) => {
        h.setAttribute("aria-level", "2");
      });
    };

    patchA11y();
    const a11yObserver = new MutationObserver(() => patchA11y());
    if (editRoot) {
      a11yObserver.observe(editRoot, { childList: true, subtree: true });
    }

    return () => {
      window.removeEventListener("cf:switch-tab", onSwitch);
      a11yObserver.disconnect();
    };
  }, []);

  const submitAction = useCallback(
    async (status: "draft" | "published") => {
      const query = status === "draft" ? "&draft=true" : "";
      const search = `?locale=${locale}&depth=0&fallback-locale=null${query}`;
      const action = formatAdminURL({
        apiRoute: api,
        path: `/${collectionSlug ?? "shops"}${id ? `/${id}` : ""}${search}`,
      });
      await submit({
        action,
        method: id ? "PATCH" : "POST",
        overrides: { _status: status },
        skipValidation: status === "draft",
      });
    },
    [api, collectionSlug, id, locale, submit],
  );

  const nextStep = SHOP_STEP_KEYS[activeTabIndex + 1] ?? null;
  const nextLabel = SHOP_STEP_NEXT_LABELS[activeTabIndex] ?? null;

  return (
    <div className="cf-shop-edit-enhancer">
      <div className="cf-mobile-sticky-bar" role="region" aria-label="Shop form quick actions">
        <button
          type="button"
          className="cf-btn cf-btn--outline"
          style={{ flex: 1 }}
          onClick={() => void submitAction("draft")}
        >
          Save draft
        </button>
        {nextStep && nextLabel ? (
          <button
            type="button"
            className="cf-btn cf-btn--primary"
            style={{ flex: 1 }}
            onClick={() => {
              switchToShopTab(nextStep);
              setActiveTabIndex(activeTabIndex + 1);
            }}
          >
            {nextLabel}
          </button>
        ) : (
          <button
            type="button"
            className="cf-btn cf-btn--primary"
            style={{ flex: 1 }}
            onClick={() => void submitAction("published")}
          >
            Publish
          </button>
        )}
      </div>
    </div>
  );
};
