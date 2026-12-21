"use client";

import {
  FormSubmit,
  PublishButton,
  useConfig,
  useDocumentInfo,
  useForm,
  useFormModified,
  useHotkey,
  useLocale,
  useOperation,
} from "@payloadcms/ui";
import { formatAdminURL } from "payload/shared";
import { useCallback, useRef } from "react";

export function ShopSaveDraftButton() {
  const {
    config: {
      routes: { api },
    },
  } = useConfig();
  const { id, collectionSlug, uploadStatus } = useDocumentInfo();
  const modified = useFormModified();
  const { code: locale } = useLocale();
  const { submit } = useForm();
  const operation = useOperation();
  const ref = useRef<HTMLButtonElement>(null);

  const disabled = (operation === "update" && !modified) || uploadStatus === "uploading";

  const handleSaveDraft = useCallback(async () => {
    if (disabled) return;
    const search = `?locale=${locale}&depth=0&fallback-locale=null&draft=true`;
    const action = formatAdminURL({
      apiRoute: api,
      path: `/${collectionSlug ?? "shops"}${id ? `/${id}` : ""}${search}`,
    });
    await submit({
      action,
      method: id ? "PATCH" : "POST",
      overrides: { _status: "draft" },
      skipValidation: true,
    });
    ref.current?.focus();
  }, [api, collectionSlug, disabled, id, locale, submit]);

  useHotkey(
    {
      cmdCtrlKey: true,
      editDepth: 1,
      keyCodes: ["s"],
    },
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      void handleSaveDraft();
    },
  );

  return (
    <FormSubmit
      buttonId="action-save-draft"
      buttonStyle="secondary"
      disabled={disabled}
      onClick={() => void handleSaveDraft()}
      ref={ref}
      size="medium"
      type="button"
    >
      Save as draft
    </FormSubmit>
  );
}

export function ShopPublishButton() {
  return <PublishButton label="Publish" />;
}
