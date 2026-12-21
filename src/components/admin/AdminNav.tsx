import type { ServerProps } from "payload";
import { isAdminUser } from "@/collections/access";
import { AdminNavClient } from "./AdminNavClient";

export async function AdminNav(props: ServerProps) {
  const { payload, user } = props;
  if (!payload) return null;

  const [shopsCount, areasCount, mediaCount] = await Promise.all([
    payload.count({ collection: "shops", user, overrideAccess: false }).catch(() => ({ totalDocs: 0 })),
    payload.count({ collection: "areas", user, overrideAccess: false }).catch(() => ({ totalDocs: 0 })),
    payload.count({ collection: "media", user, overrideAccess: false }).catch(() => ({ totalDocs: 0 })),
  ]);

  const u = (user ?? {}) as { name?: string; email?: string; role?: string };

  return (
    <AdminNavClient
      counts={{
        shops: shopsCount.totalDocs,
        areas: areasCount.totalDocs,
        media: mediaCount.totalDocs,
      }}
      user={{
        name: u.name ?? "",
        email: u.email ?? "",
        role: u.role ?? "editor",
        canManageStaff: isAdminUser(user),
      }}
    />
  );
}
