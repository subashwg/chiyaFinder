import type { PayloadRequest } from "payload";
import { describe, expect, it, vi } from "vitest";
import {
  adminOnlyAccess,
  adminOnlyFieldAccess,
  shopReadAccess,
  staffAdminPanelAccess,
  staffCreateAccess,
  staffOnlyAccess,
  staffReadAccess,
} from "@/collections/access";

function makeReq(user: Record<string, unknown> | undefined, staffCount = 1): PayloadRequest {
  return {
    user,
    payload: {
      count: vi.fn(async () => ({ totalDocs: staffCount })),
    },
  } as unknown as PayloadRequest;
}

const adminUser = { id: 1, collection: "staff", role: "admin" };
const editorUser = { id: 2, collection: "staff", role: "editor" };
const customerUser = { id: 99, collection: "customers", role: "customer" };

describe("Payload access control", () => {
  it("restricts public reads to published and non-closed shops (never drafts)", () => {
    expect(shopReadAccess({ req: makeReq(undefined) })).toEqual({
      and: [
        { _status: { equals: "published" } },
        { permanentlyClosed: { not_equals: true } },
      ],
    });
    expect(shopReadAccess({ req: makeReq(customerUser) })).toEqual({
      and: [
        { _status: { equals: "published" } },
        { permanentlyClosed: { not_equals: true } },
      ],
    });
    expect(shopReadAccess({ req: makeReq(editorUser) })).toBe(true);
    expect(shopReadAccess({ req: makeReq(adminUser) })).toBe(true);
  });

  it("allows editors to create/edit shops, areas and media, but blocks delete and staff management", () => {
    expect(staffAdminPanelAccess({ req: makeReq(editorUser) })).toBe(true);
    expect(staffOnlyAccess({ req: makeReq(editorUser) })).toBe(true);
    expect(adminOnlyAccess({ req: makeReq(editorUser) })).toBe(false);
    expect(adminOnlyFieldAccess({ req: makeReq(editorUser) })).toBe(false);

    // Editor can read only their own staff record, never other staff.
    expect(staffReadAccess({ req: makeReq(editorUser) })).toEqual({ id: { equals: 2 } });
    expect(staffReadAccess({ req: makeReq(adminUser) })).toBe(true);
    expect(staffReadAccess({ req: makeReq(undefined) })).toBe(false);
  });

  it("disables public staff sign-up once any staff user exists", async () => {
    expect(await staffCreateAccess({ req: makeReq(undefined, 0) })).toBe(true);
    expect(await staffCreateAccess({ req: makeReq(undefined, 1) })).toBe(false);
    expect(await staffCreateAccess({ req: makeReq(editorUser, 1) })).toBe(false);
    expect(await staffCreateAccess({ req: makeReq(adminUser, 1) })).toBe(true);
  });

  it("blocks future customer accounts from the admin panel and all staff writes", () => {
    expect(staffAdminPanelAccess({ req: makeReq(customerUser) })).toBe(false);
    expect(staffOnlyAccess({ req: makeReq(customerUser) })).toBe(false);
    expect(adminOnlyAccess({ req: makeReq(customerUser) })).toBe(false);
  });
});
