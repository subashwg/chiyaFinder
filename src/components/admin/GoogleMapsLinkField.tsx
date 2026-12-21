"use client";

import { useField } from "@payloadcms/ui";
import type { TextFieldClientComponent } from "payload";
import { isValidGoogleMapsLink } from "@/lib/shop-validators";

export const GoogleMapsLinkField: TextFieldClientComponent = ({ path }) => {
  const { value, setValue, showError, errorMessage } = useField<string>({ path });
  const str = typeof value === "string" ? value : "";
  const trimmed = str.trim();
  const hasValue = trimmed.length > 0;
  const isValid = hasValue ? isValidGoogleMapsLink(trimmed) : null;

  const statusId = "field-googleMapsLink-status";
  const helpId = "field-googleMapsLink-help";

  return (
    <div className="field-type cf-custom-field">
      <label className="field-label" htmlFor="field-googleMapsLink">
        Google Maps link
      </label>
      <input
        id="field-googleMapsLink"
        type="url"
        className="cf-text-input"
        placeholder="https://maps.app.goo.gl/..."
        value={str}
        onChange={(e) => setValue(e.target.value)}
        aria-invalid={isValid === false || Boolean(showError)}
        aria-describedby={`${statusId} ${helpId}`}
      />
      <div id={statusId} className="cf-field-feedback">
        {isValid === true && (
          <span className="cf-field-status cf-field-status--ok">Looks right</span>
        )}
        {(isValid === false || (showError && errorMessage)) && (
          <span className="cf-field-status cf-field-status--err" role="alert">
            {errorMessage || "Link must use google.com/maps, maps.app.goo.gl, or goo.gl/maps."}
          </span>
        )}
      </div>
      <p id={helpId} className="field-description">
        Only paste the link — never copy Google&apos;s ratings, photos or reviews. Full URLs with @lat,lng prefill empty coordinates on save.
      </p>
    </div>
  );
};
