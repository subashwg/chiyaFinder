import type { CollectionConfig } from "payload";
import {
  adminOnlyAccess,
  adminOnlyFieldAccess,
  staffAdminPanelAccess,
  staffCreateAccess,
  staffReadAccess,
} from "./access";

export const Staff: CollectionConfig = {
  slug: "staff",
  auth: true,
  admin: {
    useAsTitle: "name",
    defaultColumns: ["name", "email", "role", "updatedAt"],
    listSearchableFields: ["name", "email"],
    components: {
      afterListTable: ["@/components/admin/CollectionEmptyState#CollectionEmptyState"],
    },
  },
  access: {
    admin: staffAdminPanelAccess,
    read: staffReadAccess,
    create: staffCreateAccess,
    update: adminOnlyAccess,
    delete: adminOnlyAccess,
  },
  hooks: {
    beforeChange: [
      async ({ data, operation, req }) => {
        if (operation === "create" && data) {
          const { totalDocs } = await req.payload.count({
            collection: "staff",
            req,
            overrideAccess: true,
          });
          if (totalDocs === 0) {
            return { ...data, role: "admin" };
          }
        }
        return data;
      },
    ],
  },
  fields: [
    {
      name: "name",
      type: "text",
      required: true,
    },
    {
      name: "role",
      type: "select",
      required: true,
      defaultValue: "editor",
      options: [
        { label: "Admin", value: "admin" },
        { label: "Editor", value: "editor" },
      ],
      access: {
        update: adminOnlyFieldAccess,
      },
      admin: {
        description: "First staff user is always Admin. Editors can manage shops, areas and media, but not delete shops or manage staff.",
        components: {
          Cell: "@/components/admin/RoleCell#RoleCell",
        },
      },
    },
  ],
};
