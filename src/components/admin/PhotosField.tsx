"use client";

import { useField } from "@payloadcms/ui";
import type { RelationshipFieldClientComponent } from "payload";
import { useEffect, useId, useRef, useState } from "react";
import { ALLOWED_MEDIA_MIME_TYPES, MAX_MEDIA_BYTES, MAX_PHOTOS } from "@/lib/constants";

interface MediaDoc {
  id: string | number;
  alt?: string;
  filename?: string;
  url?: string;
  sizes?: {
    thumb?: { url?: string };
    card?: { url?: string };
  };
}

function toIdList(raw: unknown): Array<string | number> {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (typeof item === "number" || typeof item === "string") return item;
      if (item && typeof item === "object" && "id" in item) {
        const id = (item as { id?: unknown }).id;
        if (typeof id === "number" || typeof id === "string") return id;
      }
      return null;
    })
    .filter((v): v is string | number => v !== null);
}

export const PhotosField: RelationshipFieldClientComponent = ({ path = "photos" }) => {
  const { value, setValue } = useField<unknown[]>({ path });
  const selectedIds = toIdList(value);

  const [mediaMap, setMediaMap] = useState<Map<string, MediaDoc>>(new Map());
  const [recentMedia, setRecentMedia] = useState<MediaDoc[]>([]);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [altText, setAltText] = useState("");
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const altInputId = useId();
  const fileInputId = useId();
  const errId = useId();

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/media?limit=50&sort=-createdAt", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { docs?: MediaDoc[] } | null) => {
        if (!json?.docs) return;
        const docs = json.docs;
        setRecentMedia(docs);
        setMediaMap((prev) => {
          const next = new Map(prev);
          for (const d of docs) next.set(String(d.id), d);
          return next;
        });
      })
      .catch(() => {
        // Ignore transient or aborted fetch errors.
      });
    return () => controller.abort();
  }, []);

  const validateAndStageFile = (file: File | null) => {
    setErrorMsg(null);
    if (!file) return;
    if (!(ALLOWED_MEDIA_MIME_TYPES as readonly string[]).includes(file.type)) {
      setErrorMsg("Only JPEG, PNG, and WebP images are allowed.");
      return;
    }
    if (file.size > MAX_MEDIA_BYTES) {
      setErrorMsg("Image must be 5 MB or smaller.");
      return;
    }
    setPendingFile(file);
  };

  const handleUpload = async () => {
    setErrorMsg(null);
    if (!pendingFile) {
      setErrorMsg("Choose a photo file first.");
      return;
    }
    if (!altText.trim()) {
      setErrorMsg("Alt text is required so screen-reader visitors know what the photo shows.");
      return;
    }
    if (selectedIds.length >= MAX_PHOTOS) {
      setErrorMsg(`You can attach up to ${MAX_PHOTOS} photos.`);
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", pendingFile);
      formData.append("_payload", JSON.stringify({ alt: altText.trim() }));

      const res = await fetch("/api/media", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { errors?: Array<{ message?: string }> } | null;
        throw new Error(data?.errors?.[0]?.message || "Could not upload photo.");
      }
      const created = (await res.json()) as { doc?: MediaDoc };
      if (created.doc) {
        const doc = created.doc;
        setMediaMap((prev) => new Map(prev).set(String(doc.id), doc));
        setRecentMedia((prev) => [doc, ...prev]);
        setValue([...selectedIds, doc.id]);
      }
      setPendingFile(null);
      setAltText("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not upload photo.");
    } finally {
      setUploading(false);
    }
  };

  const movePhoto = (index: number, delta: -1 | 1) => {
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= selectedIds.length) return;
    const copy = [...selectedIds];
    const [item] = copy.splice(index, 1);
    if (item === undefined) return;
    copy.splice(nextIndex, 0, item);
    setValue(copy);
  };

  const removePhoto = (index: number) => {
    const copy = selectedIds.filter((_, idx) => idx !== index);
    setValue(copy);
  };

  const attachExisting = (id: string | number) => {
    if (selectedIds.length >= MAX_PHOTOS) return;
    if (selectedIds.some((existing) => String(existing) === String(id))) return;
    setValue([...selectedIds, id]);
  };

  const unattachedMedia = recentMedia.filter((m) => !selectedIds.some((id) => String(id) === String(m.id)));

  return (
    <div className="field-type cf-photos-field" data-testid="admin-photos-field">
      <div className="cf-photos-header">
        <span className="cf-field-title">Shop photos ({selectedIds.length} of {MAX_PHOTOS})</span>
        <p className="field-description">
          Take your own photos or upload originals (JPEG, PNG, WebP, max 5 MB). Never copy photos from Google. First photo is the cover.
        </p>
      </div>

      {selectedIds.length > 0 && (
        <ul className="cf-photo-list">
          {selectedIds.map((id, idx) => {
            const doc = mediaMap.get(String(id));
            const thumb = doc?.sizes?.thumb?.url || doc?.sizes?.card?.url || doc?.url || null;
            const alt = doc?.alt || doc?.filename || `Photo ${idx + 1}`;
            return (
              <li key={String(id)} className="cf-photo-item">
                <div className="cf-photo-item__preview">
                  {thumb ? (
                    <img src={thumb} alt={alt} className="cf-photo-item__img" />
                  ) : (
                    <div className="cf-photo-item__placeholder">Photo</div>
                  )}
                </div>
                <div className="cf-photo-item__info">
                  <div className="cf-photo-item__badges">
                    {idx === 0 && <span className="cf-plate-badge">Cover</span>}
                    <span className="cf-photo-item__alt">{alt}</span>
                  </div>
                  <div className="cf-photo-item__actions">
                    <button
                      type="button"
                      className="cf-btn cf-btn--outline cf-btn--sm"
                      disabled={idx === 0}
                      onClick={() => movePhoto(idx, -1)}
                      aria-label={`Move ${alt} earlier`}
                    >
                      Move up
                    </button>
                    <button
                      type="button"
                      className="cf-btn cf-btn--outline cf-btn--sm"
                      disabled={idx === selectedIds.length - 1}
                      onClick={() => movePhoto(idx, 1)}
                      aria-label={`Move ${alt} later`}
                    >
                      Move down
                    </button>
                    <button
                      type="button"
                      className="cf-btn cf-btn--danger-outline cf-btn--sm"
                      onClick={() => removePhoto(idx)}
                      aria-label={`Remove ${alt}`}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {selectedIds.length < MAX_PHOTOS && (
        <div
          className={`cf-dropzone${dragActive ? " cf-dropzone--active" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            validateAndStageFile(e.dataTransfer.files?.[0] ?? null);
          }}
        >
          <div className="cf-dropzone__file-row">
            <label htmlFor={fileInputId} className="cf-btn cf-btn--outline">
              Choose photo or camera
            </label>
            <input
              ref={fileInputRef}
              id={fileInputId}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              className="sr-only"
              onChange={(e) => validateAndStageFile(e.target.files?.[0] ?? null)}
            />
            <span className="cf-dropzone__filename">
              {pendingFile ? pendingFile.name : "or drag and drop a JPEG, PNG or WebP image here"}
            </span>
          </div>

          <div className="cf-dropzone__alt-row">
            <label htmlFor={altInputId}>Alt text (required)</label>
            <input
              id={altInputId}
              type="text"
              className="cf-text-input"
              placeholder="e.g. Brass kettle boiling masala tea at counter"
              value={altText}
              aria-describedby={errorMsg ? errId : undefined}
              onChange={(e) => setAltText(e.target.value)}
            />
            <button
              type="button"
              className="cf-btn cf-btn--primary"
              disabled={uploading}
              onClick={() => void handleUpload()}
            >
              {uploading ? "Uploading..." : "Upload photo"}
            </button>
          </div>

          {errorMsg && (
            <p id={errId} className="cf-field-status cf-field-status--err" role="alert">
              {errorMsg}
            </p>
          )}
        </div>
      )}

      {selectedIds.length < MAX_PHOTOS && unattachedMedia.length > 0 && (
        <div className="cf-existing-photos">
          <label htmlFor="cf-attach-existing-photo">Or attach an existing photo</label>
          <select
            id="cf-attach-existing-photo"
            className="cf-select-input"
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) {
                attachExisting(e.target.value);
                e.target.value = "";
              }
            }}
          >
            <option value="">Choose from Photos library...</option>
            {unattachedMedia.map((m) => (
              <option key={String(m.id)} value={String(m.id)}>
                {m.alt || m.filename || `Photo #${m.id}`}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
};
