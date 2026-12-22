import { ValidationError, type CollectionConfig } from "payload";
import { invalidateShopCaches } from "@/lib/cache-invalidation";
import { MAX_DESCRIPTION_LENGTH, MAX_PHOTOS, MAX_TAGS, SHOP_DAYS } from "@/lib/constants";
import { isSafeHttpUrl } from "@/lib/schemas";
import {
  findNearbyDuplicate,
  findNearbyShopsWithinRadius,
  prefillCoordsFromGoogleMapsLink,
  slugify,
  validateGoogleMapsLink,
  validateLatitude,
  validateLongitude,
  validateOpeningHours,
  validateTags,
} from "@/lib/shop-validators";
import { adminOnlyAccess, shopReadAccess, staffOnlyAccess } from "./access";

const DAY_LABELS: Record<(typeof SHOP_DAYS)[number], string> = {
  monday: "Monday",
  tuesday: "Tuesday",
  wednesday: "Wednesday",
  thursday: "Thursday",
  friday: "Friday",
  saturday: "Saturday",
  sunday: "Sunday",
};

const DEFAULT_OPENING_HOURS = SHOP_DAYS.map((day) => ({
  day,
  closed: false,
  opens: "06:00",
  closes: "20:00",
  closesNextDay: false,
}));

export const Shops: CollectionConfig = {
  slug: "shops",
  versions: {
    drafts: true,
  },
  admin: {
    useAsTitle: "name",
    defaultColumns: ["name", "type", "area", "_status", "updatedAt"],
    listSearchableFields: ["name"],
    components: {
      edit: {
        beforeDocumentControls: ["@/components/admin/ShopSaveStatus#ShopSaveStatus"],
        SaveDraftButton: "@/components/admin/ShopSaveButtons#ShopSaveDraftButton",
        PublishButton: "@/components/admin/ShopSaveButtons#ShopPublishButton",
      },
      views: {
        list: {
          Component: "@/components/admin/ShopsListView#ShopsListView",
        },
      },
    },
  },
  access: {
    read: shopReadAccess,
    create: staffOnlyAccess,
    update: staffOnlyAccess,
    delete: adminOnlyAccess,
  },
  hooks: {
    beforeValidate: [
      async ({ data, originalDoc, req }) => {
        if (!data) return data;
        const next = { ...data };

        // 1. Prefill empty coordinates from a full Google Maps URL (never overwrite editor input).
        const coords = prefillCoordsFromGoogleMapsLink({
          googleMapsLink: typeof next.googleMapsLink === "string" ? next.googleMapsLink : null,
          latitude: typeof next.latitude === "number" ? next.latitude : null,
          longitude: typeof next.longitude === "number" ? next.longitude : null,
        });
        if (coords.latitude !== undefined && coords.latitude !== null) next.latitude = coords.latitude;
        if (coords.longitude !== undefined && coords.longitude !== null) next.longitude = coords.longitude;

        // 2. Auto-generate slug from name + area if missing.
        if (!next.slug && typeof next.name === "string" && next.name.trim()) {
          let areaPart = "";
          if (next.area && typeof next.area === "object" && "name" in next.area) {
            areaPart = String((next.area as { name?: unknown }).name ?? "");
          } else if (typeof next.area === "string" || typeof next.area === "number") {
            try {
              const areaDoc = await req.payload.findByID({
                collection: "areas",
                id: next.area,
                req,
                overrideAccess: true,
                depth: 0,
              });
              if (areaDoc && typeof areaDoc.name === "string") areaPart = areaDoc.name;
            } catch {
              // Area validation will report missing/invalid area if needed.
            }
          }
          next.slug = slugify(`${next.name} ${areaPart}`.trim());
        }

        // 3. Duplicate guard:
        // - Same normalised name within 50 m always requires confirmNotDuplicate.
        // - Publishing when any active (non-closed) shop is within 50 m also requires confirmNotDuplicate.
        if (
          typeof next.latitude === "number" &&
          Number.isFinite(next.latitude) &&
          typeof next.longitude === "number" &&
          Number.isFinite(next.longitude) &&
          next.confirmNotDuplicate !== true
        ) {
          const existing = await req.payload.find({
            collection: "shops",
            req,
            overrideAccess: true,
            limit: 1000,
            depth: 0,
          });
          const candidates = existing.docs
            .filter((d) => typeof d.name === "string" && typeof d.latitude === "number" && typeof d.longitude === "number")
            .map((d) => ({
              id: d.id,
              name: d.name as string,
              latitude: d.latitude as number,
              longitude: d.longitude as number,
              permanentlyClosed: Boolean(d.permanentlyClosed),
              status: typeof d._status === "string" ? d._status : "draft",
            }));

          if (typeof next.name === "string") {
            const dup = findNearbyDuplicate(
              {
                id: originalDoc?.id ?? null,
                name: next.name,
                latitude: next.latitude,
                longitude: next.longitude,
              },
              candidates,
            );
            if (dup) {
              throw new ValidationError({
                collection: "shops",
                req,
                errors: [
                  {
                    path: "confirmNotDuplicate",
                    message: `A shop named "${dup.name}" already exists within 50 m. Tick "This is a different shop" to save anyway.`,
                  },
                ],
              });
            }
          }

          if (next._status === "published" && next.permanentlyClosed !== true) {
            const activeNearby = findNearbyShopsWithinRadius(
              {
                id: originalDoc?.id ?? null,
                latitude: next.latitude,
                longitude: next.longitude,
              },
              candidates.filter((c) => c.status === "published" && !c.permanentlyClosed),
            );
            if (activeNearby.length > 0) {
              throw new ValidationError({
                collection: "shops",
                req,
                errors: [
                  {
                    path: "confirmNotDuplicate",
                    message: `${activeNearby.length} ${activeNearby.length === 1 ? "shop is" : "shops are"} already within 50 m. Tick "This is a different shop" to publish anyway.`,
                  },
                ],
              });
            }
          }
        }

        return next;
      },
    ],
    beforeChange: [
      ({ data, operation, originalDoc, req }) => {
        if (!data) return data;
        const next = { ...data };
        const userId = req.user?.collection === "staff" ? req.user.id : undefined;

        if (operation === "create" && userId !== undefined) {
          next.createdBy = userId;
        } else if (originalDoc?.createdBy !== undefined) {
          next.createdBy = originalDoc.createdBy;
        }
        if (userId !== undefined) {
          next.updatedBy = userId;
        }
        return next;
      },
    ],
    afterChange: [() => invalidateShopCaches()],
    afterDelete: [() => invalidateShopCaches()],
  },
  fields: [
    {
      name: "formEnhancer",
      type: "ui",
      admin: {
        components: {
          Field: "@/components/admin/ShopFormEnhancer#ShopFormEnhancer",
        },
      },
    },
    {
      type: "tabs",
      tabs: [
        {
          label: "1 Basics",
          fields: [
            {
              name: "name",
              type: "text",
              required: true,
            },
            {
              name: "slug",
              type: "text",
              required: true,
              unique: true,
              admin: {
                description: "Auto-generated from name and area if left blank.",
              },
            },
            {
              type: "row",
              fields: [
                {
                  name: "type",
                  type: "select",
                  required: true,
                  index: true,
                  defaultValue: "tea_shop",
                  options: [
                    { label: "Tea shop", value: "tea_shop" },
                    { label: "Cafe", value: "cafe" },
                  ],
                },
                {
                  name: "area",
                  type: "relationship",
                  relationTo: "areas",
                  required: true,
                  index: true,
                  admin: {
                    allowCreate: false,
                    allowEdit: false,
                    description: "Add new neighbourhoods under Areas -> Create New.",
                  },
                },
                {
                  name: "priceLevel",
                  type: "select",
                  options: [
                    { label: "Budget", value: "budget" },
                    { label: "Mid-range", value: "mid-range" },
                    { label: "Pricey", value: "pricey" },
                  ],
                },
              ],
            },
            {
              name: "description",
              type: "textarea",
              maxLength: MAX_DESCRIPTION_LENGTH,
              admin: {
                description: "Plain text only (max 600 chars). Visit or call the shop and write your own description — never copy from Google.",
              },
            },
            {
              name: "tags",
              type: "array",
              maxRows: MAX_TAGS,
              validate: validateTags,
              admin: {
                description: "Up to 8 short keywords (max 24 chars each), e.g. masala, matka, snacks.",
              },
              fields: [
                {
                  name: "tag",
                  type: "text",
                  required: true,
                  maxLength: 24,
                },
              ],
            },
            {
              type: "row",
              fields: [
                {
                  name: "phone",
                  type: "text",
                },
                {
                  name: "website",
                  type: "text",
                  validate: (value: unknown) => {
                    if (value === null || value === undefined || value === "") return true;
                    return typeof value === "string" && isSafeHttpUrl(value.trim())
                      ? true
                      : "Website must be a valid http:// or https:// URL.";
                  },
                },
              ],
            },
          ],
        },
        {
          label: "2 Location",
          fields: [
            {
              name: "mapPicker",
              type: "ui",
              admin: {
                components: {
                  Field: "@/components/admin/MapPickerField#MapPickerField",
                },
              },
            },
            {
              type: "row",
              fields: [
                {
                  name: "latitude",
                  type: "number",
                  required: true,
                  index: true,
                  validate: validateLatitude,
                  admin: {
                    step: 0.000001,
                    description: "Nepal latitude (26 to 31), e.g. 27.7172. Click the map above or enter manually.",
                  },
                },
                {
                  name: "longitude",
                  type: "number",
                  required: true,
                  index: true,
                  validate: validateLongitude,
                  admin: {
                    step: 0.000001,
                    description: "Nepal longitude (80 to 89), e.g. 85.3240. Click the map above or enter manually.",
                  },
                },
              ],
            },
            {
              name: "addressText",
              type: "text",
              admin: {
                description: "Plain text street or landmark description (never rendered as HTML).",
              },
            },
            {
              name: "googleMapsLink",
              type: "text",
              validate: validateGoogleMapsLink,
              admin: {
                description:
                  "Optional google.com/maps, maps.app.goo.gl, or goo.gl/maps link. Full URLs with @lat,lng or !3dLAT!4dLNG prefill empty coordinates.",
                components: {
                  Field: "@/components/admin/GoogleMapsLinkField#GoogleMapsLinkField",
                },
              },
            },
            {
              name: "confirmNotDuplicate",
              type: "checkbox",
              defaultValue: false,
              admin: {
                description: "Tick only if this is genuinely a different shop within 50 m of an existing shop with the same name.",
                components: {
                  Field: "@/components/admin/ConfirmDuplicateField#ConfirmDuplicateField",
                },
              },
            },
          ],
        },
        {
          label: "3 Hours",
          fields: [
            {
              name: "openingHours",
              type: "array",
              minRows: 7,
              maxRows: 7,
              defaultValue: DEFAULT_OPENING_HOURS,
              validate: validateOpeningHours,
              admin: {
                description:
                  "All 7 days in 24-hour HH:mm (Asia/Kathmandu). Tick 'Closes next day' for late shifts past midnight. Never copy hours from Google.",
                components: {
                  Field: "@/components/admin/HoursField#HoursField",
                },
              },
              fields: [
                {
                  type: "row",
                  fields: [
                    {
                      name: "day",
                      type: "select",
                      required: true,
                      options: SHOP_DAYS.map((d) => ({ label: DAY_LABELS[d], value: d })),
                    },
                    {
                      name: "closed",
                      type: "checkbox",
                      defaultValue: false,
                    },
                    {
                      name: "opens",
                      type: "text",
                      admin: {
                        placeholder: "06:00",
                        condition: (_data, siblingData) => siblingData?.closed !== true,
                      },
                    },
                    {
                      name: "closes",
                      type: "text",
                      admin: {
                        placeholder: "20:00",
                        condition: (_data, siblingData) => siblingData?.closed !== true,
                      },
                    },
                    {
                      name: "closesNextDay",
                      type: "checkbox",
                      defaultValue: false,
                      admin: {
                        condition: (_data, siblingData) => siblingData?.closed !== true,
                      },
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: "4 Photos",
          fields: [
            {
              name: "photos",
              type: "relationship",
              relationTo: "media",
              hasMany: true,
              maxRows: MAX_PHOTOS,
              admin: {
                description: "Up to 3 original photos (JPEG, PNG, or WebP, max 5 MB). Never copy photos from Google.",
                components: {
                  Field: "@/components/admin/PhotosField#PhotosField",
                },
              },
            },
          ],
        },
        {
          label: "5 Status",
          fields: [
            {
              name: "featured",
              type: "checkbox",
              defaultValue: false,
              admin: {
                description: "Featured shops appear first under Popular when location is off.",
              },
            },
            {
              name: "permanentlyClosed",
              type: "checkbox",
              defaultValue: false,
              index: true,
              admin: {
                disableListColumn: true,
                description: "Hides this shop from the public app without deleting its record or version history.",
                components: {
                  Field: "@/components/admin/StatusTabField#StatusTabField",
                },
              },
            },
          ],
        },
      ],
    },
    {
      name: "shopSidebarCards",
      type: "ui",
      admin: {
        position: "sidebar",
        components: {
          Field: "@/components/admin/ShopSidebarCards#ShopSidebarCards",
        },
      },
    },
    {
      name: "ratingAverage",
      type: "number",
      admin: {
        readOnly: true,
        hidden: true,
        position: "sidebar",
        description: "Managed automatically by future customer reviews.",
      },
      access: {
        create: () => false,
        update: () => false,
      },
    },
    {
      name: "ratingCount",
      type: "number",
      defaultValue: 0,
      admin: {
        readOnly: true,
        hidden: true,
        position: "sidebar",
        description: "Managed automatically by future customer reviews.",
      },
      access: {
        create: () => false,
        update: () => false,
      },
    },
    {
      name: "createdBy",
      type: "relationship",
      relationTo: "staff",
      admin: {
        readOnly: true,
        hidden: true,
        position: "sidebar",
      },
      access: {
        create: () => false,
        update: () => false,
      },
    },
    {
      name: "updatedBy",
      type: "relationship",
      relationTo: "staff",
      admin: {
        readOnly: true,
        hidden: true,
        position: "sidebar",
      },
      access: {
        create: () => false,
        update: () => false,
      },
    },
  ],
};
