import type { Access, FieldAccess, Where } from "payload";

export interface AuthPrincipal {
  id?: string | number;
  collection?: string;
  role?: string;
}

export function isStaffUser(user: unknown): user is AuthPrincipal {
  if (!user || typeof user !== "object") return false;
  const u = user as AuthPrincipal;
  return u.collection === "staff" && (u.role === "admin" || u.role === "editor");
}

export function isAdminUser(user: unknown): user is AuthPrincipal {
  if (!user || typeof user !== "object") return false;
  const u = user as AuthPrincipal;
  return u.collection === "staff" && u.role === "admin";
}

export const staffAdminPanelAccess = ({ req }: { req: { user?: unknown } }): boolean => isStaffUser(req.user);

export const staffReadAccess: Access = ({ req }) => {
  const principal: unknown = req.user;
  if (isAdminUser(principal)) return true;
  if (isStaffUser(principal) && principal.id !== undefined) {
    return { id: { equals: principal.id } };
  }
  return false;
};

/**
 * Public sign-up is disabled: once the first admin exists, only an admin can create staff.
 * When zero staff exist, Payload's create-first-user screen can create the initial admin.
 */
export const staffCreateAccess: Access = async ({ req }) => {
  if (isAdminUser(req.user)) return true;
  const { totalDocs } = await req.payload.count({
    collection: "staff",
    req,
    overrideAccess: true,
  });
  return totalDocs === 0;
};

export const adminOnlyAccess: Access = ({ req }) => isAdminUser(req.user);
export const adminOnlyFieldAccess: FieldAccess = ({ req }) => isAdminUser(req.user);
export const staffOnlyAccess: Access = ({ req }) => isStaffUser(req.user);

export const publicReadAccess: Access = () => true;

/**
 * Public callers (including REST and GraphQL) may only read published shops
 * that are not permanently closed. Drafts and closed shops are hidden.
 */
export const shopReadAccess: Access = ({ req }): boolean | Where => {
  if (isStaffUser(req.user)) return true;
  return {
    and: [
      { _status: { equals: "published" } },
      { permanentlyClosed: { not_equals: true } },
    ],
  };
};
