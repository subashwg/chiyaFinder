"use client";

import { useDocumentInfo, useFormModified } from "@payloadcms/ui";

function formatTimeHHMM(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function ShopSaveStatus() {
  const { id, savedDocumentData } = useDocumentInfo();
  const modified = useFormModified();

  const updatedAt =
    savedDocumentData && typeof savedDocumentData.updatedAt === "string" ? savedDocumentData.updatedAt : null;

  let text = "Not saved yet";
  if (id && updatedAt) {
    const time = formatTimeHHMM(updatedAt);
    text = modified ? `Unsaved changes (last saved ${time})` : `Saved at ${time}`;
  } else if (modified) {
    text = "Not saved yet — unsaved changes";
  }

  return (
    <span className="cf-save-status" role="status" aria-live="polite" data-testid="shop-save-status">
      {text}
    </span>
  );
}
