"use client";

import { CheckboxField, useAllFormFields, useDocumentInfo } from "@payloadcms/ui";
import type { CheckboxFieldClientComponent } from "payload";

export const StatusTabField: CheckboxFieldClientComponent = (props) => {
  const { path, field } = props;
  const [fields] = useAllFormFields();
  const { savedDocumentData } = useDocumentInfo();

  const permanentlyClosed = fields["permanentlyClosed"]?.value === true;
  const docStatus =
    typeof fields["_status"]?.value === "string"
      ? fields["_status"].value
      : typeof savedDocumentData?._status === "string"
        ? savedDocumentData._status
        : "draft";

  const statusTone = permanentlyClosed ? "closed" : docStatus === "published" ? "published" : "draft";
  const statusLabel = permanentlyClosed ? "Closed for good" : docStatus === "published" ? "Published" : "Draft";

  return (
    <div className="cf-status-tab-wrap">
      <div className="cf-card cf-status-summary-card">
        <div className="cf-status-summary-card__row">
          <span className="cf-field-title">Visibility on ChiyaFinder</span>
          <span className={`cf-status cf-status--${statusTone}`}>
            <span className="cf-status__dot" aria-hidden="true" />
            <span>{statusLabel}</span>
          </span>
        </div>
        <p className="field-description" style={{ marginTop: "6px" }}>
          {permanentlyClosed
            ? "Shown as closed, never in Open now. Hidden from the public nearest-first list without deleting its history."
            : docStatus === "published"
              ? "Visible in the public ChiyaFinder app right now. Use Save as draft to pull back edits, or tick Closed for good below."
              : "Drafts are visible only in Admin until you press Publish in the header."}
        </p>
      </div>

      <div className="cf-closed-toggle-box">
        <CheckboxField
          {...props}
          field={{
            ...field,
            label: "Closed for good",
          }}
          path={path}
        />
      </div>
    </div>
  );
};
