import path from "node:path";
import { fileURLToPath } from "node:url";
import { postgresAdapter } from "@payloadcms/db-postgres";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { s3Storage } from "@payloadcms/storage-s3";
import { buildConfig } from "payload";
import sharp from "sharp";
import { Areas } from "./collections/Areas";
import { Media } from "./collections/Media";
import { Shops } from "./collections/Shops";
import { Staff } from "./collections/Staff";

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

const connectionString = process.env.TEST_DATABASE_URI?.trim() || process.env.DATABASE_URI?.trim() || "";
const r2Enabled = Boolean(
  process.env.R2_BUCKET?.trim() &&
    process.env.R2_ENDPOINT?.trim() &&
    process.env.R2_ACCESS_KEY_ID?.trim() &&
    process.env.R2_SECRET_ACCESS_KEY?.trim(),
);

export default buildConfig({
  admin: {
    user: Staff.slug,
    avatar: {
      Component: "@/components/admin/AdminAvatar#AdminAvatar",
    },
    meta: {
      titleSuffix: " · ChiyaFinder Admin",
    },
    components: {
      Nav: "@/components/admin/AdminNav#AdminNav",
      views: {
        dashboard: {
          Component: "@/components/admin/AdminDashboard#AdminDashboard",
        },
      },
      graphics: {
        Icon: "@/components/admin/AdminGraphics#AdminIcon",
        Logo: "@/components/admin/AdminGraphics#AdminLogo",
      },
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  collections: [Staff, Areas, Media, Shops],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET?.trim() || "chiya-dev-secret-change-in-production",
  typescript: {
    outputFile: path.resolve(dirname, "payload-types.ts"),
  },
  db: postgresAdapter({
    pool: {
      connectionString,
    },
    push: process.env.NODE_ENV !== "production" || process.env.ALLOW_TEST_SEED === "true",
  }),
  sharp,
  plugins: [
    s3Storage({
      enabled: r2Enabled,
      disableLocalStorage: true,
      collections: {
        media: true,
      },
      bucket: process.env.R2_BUCKET?.trim() || "chiya-media",
      config: {
        endpoint: process.env.R2_ENDPOINT?.trim(),
        region: "auto",
        forcePathStyle: true,
        credentials: {
          accessKeyId: process.env.R2_ACCESS_KEY_ID?.trim() || "",
          secretAccessKey: process.env.R2_SECRET_ACCESS_KEY?.trim() || "",
        },
      },
    }),
  ],
});
