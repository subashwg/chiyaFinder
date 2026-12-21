import type { CollectionConfig } from "payload";
import { invalidateShopCaches } from "@/lib/cache-invalidation";
import { slugify } from "@/lib/shop-validators";
import { adminOnlyAccess, publicReadAccess, staffOnlyAccess } from "./access";

export const Areas: CollectionConfig = {
  slug: "areas",
  admin: {
    useAsTitle: "name",
    defaultColumns: ["name", "slug", "updatedAt"],
    listSearchableFields: ["name"],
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
  hooks: {
    beforeValidate: [
      ({ data }) => {
        if (!data) return data;
        if (!data.slug && typeof data.name === "string" && data.name.trim()) {
          return { ...data, slug: slugify(data.name) };
        }
        return data;
      },
    ],
    afterChange: [() => invalidateShopCaches()],
    afterDelete: [() => invalidateShopCaches()],
  },
  fields: [
    {
      name: "name",
      type: "text",
      required: true,
      unique: true,
    },
    {
      name: "slug",
      type: "text",
      required: true,
      unique: true,
      admin: {
        description: "URL-safe identifier. Auto-filled from name if left blank.",
      },
    },
    {
      name: "areaCenterMap",
      type: "ui",
      admin: {
        components: {
          Field: "@/components/admin/AreaCenterMapField#AreaCenterMapField",
        },
      },
    },
  ],
};
