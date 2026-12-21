import { APIError, type CollectionConfig } from "payload";
import { ALLOWED_MEDIA_MIME_TYPES, MAX_MEDIA_BYTES } from "@/lib/constants";
import { adminOnlyAccess, publicReadAccess, staffOnlyAccess } from "./access";

export const Media: CollectionConfig = {
  slug: "media",
  labels: {
    singular: "Photo",
    plural: "Photos",
  },
  admin: {
    useAsTitle: "alt",
    defaultColumns: ["filename", "alt", "updatedAt"],
    listSearchableFields: ["alt", "filename"],
    components: {
      afterListTable: ["@/components/admin/CollectionEmptyState#CollectionEmptyState"],
    },
  },
  access: {
    read: publicReadAccess,
    create: staffOnlyAccess,
    update: staffOnlyAccess,
    delete: adminOnlyAccess,
  },
  upload: {
    mimeTypes: [...ALLOWED_MEDIA_MIME_TYPES],
    adminThumbnail: "thumb",
    imageSizes: [
      {
        name: "thumb",
        width: 160,
        position: "centre",
      },
      {
        name: "card",
        width: 480,
        position: "centre",
      },
      {
        name: "hero",
        width: 800,
        position: "centre",
      },
    ],
  },
  hooks: {
    beforeOperation: [
      ({ args, operation }) => {
        if ((operation === "create" || operation === "update") && args.req?.file) {
          const { size, mimetype } = args.req.file;
          if (typeof size === "number" && size > MAX_MEDIA_BYTES) {
            throw new APIError("Image must be 5 MB or smaller.", 400);
          }
          if (mimetype && !(ALLOWED_MEDIA_MIME_TYPES as readonly string[]).includes(mimetype)) {
            throw new APIError("Only JPEG, PNG, and WebP images are allowed.", 400);
          }
        }
        return args;
      },
    ],
  },
  fields: [
    {
      name: "alt",
      type: "text",
      required: true,
      admin: {
        description: "Required short description of the shop photo for accessibility.",
      },
    },
  ],
};
