import { describe, expect, it, vi } from "vitest";
import { assertSafeTestDatabase } from "@/lib/test-db-guard";
import { runCleanup, type CleanupDoc, type CleanupPayloadClient } from "../../scripts/cleanup-demo-data";

function makeCleanupPayload(docs: CleanupDoc[]) {
  const deleted: Array<string | number> = [];
  const payload: CleanupPayloadClient = {
    find: vi.fn(async () => ({ docs, totalDocs: docs.length })),
    delete: vi.fn(async ({ id }) => {
      deleted.push(id);
      return { id };
    }),
  };
  return { payload, deleted };
}

describe("cleanup-demo-data script", () => {
  const sampleDocs: CleanupDoc[] = [
    { id: 1, name: "Sunrise Chiya Pasal", slug: "sunrise-chiya-pasal", addressText: "Corner of the main chowk (sample)" },
    { id: 2, name: "Tin Roof Tea Corner", slug: "tin-roof-tea-corner", addressText: "Thamel" },
    { id: "demo_99_x", name: "Test Seeded", slug: "demo_99_x", addressText: "Patan" },
    { id: 4, name: "Real Patan Chiya Ghar", slug: "real-patan-chiya-ghar", addressText: "Mangal Bazar" },
  ];

  it("defaults to dry-run: prints database name, counts, and refuses to delete without confirm", async () => {
    const { payload, deleted } = makeCleanupPayload(sampleDocs);
    const logs: string[] = [];

    const summary = await runCleanup({
      payload,
      databaseUri: "postgresql://user:pass@localhost:5432/chiya_prod",
      confirm: false,
      log: (line) => logs.push(line),
    });

    expect(summary.dryRun).toBe(true);
    expect(summary.databaseName).toBe("chiya_prod");
    expect(summary.totalShops).toBe(4);
    expect(summary.matchedCount).toBe(3);
    expect(summary.deletedCount).toBe(0);
    expect(deleted).toEqual([]);
    expect(payload.delete).not.toHaveBeenCalled();
    expect(logs.join("\n")).toContain("Database: chiya_prod");
    expect(logs.join("\n")).toContain("backup");
  });

  it("deletes only matched demo records when confirm is true", async () => {
    const { payload, deleted } = makeCleanupPayload(sampleDocs);
    const summary = await runCleanup({
      payload,
      databaseUri: "postgresql://user:pass@localhost:5432/chiya_prod",
      confirm: true,
      log: () => {},
    });

    expect(summary.dryRun).toBe(false);
    expect(summary.deletedCount).toBe(3);
    expect(deleted).toEqual([1, 2, "demo_99_x"]);
  });
});

describe("assertSafeTestDatabase guard", () => {
  it("refuses empty URIs and non-test database names", () => {
    expect(() => assertSafeTestDatabase(undefined)).toThrow(/empty/);
    expect(() => assertSafeTestDatabase("postgresql://u:p@host:5432/chiya_prod")).toThrow(/must contain "test"/);
    expect(() =>
      assertSafeTestDatabase("postgresql://u:p@host:5432/chiya_prod", {
        realDatabaseUri: "postgresql://u:p@host:5432/chiya_prod",
        allowTestSeed: "true",
      }),
    ).toThrow(/Refusing to seed/);
  });

  it("allows databases whose name contains test or explicit ALLOW_TEST_SEED with distinct URI", () => {
    expect(() => assertSafeTestDatabase("postgresql://u:p@127.0.0.1:5433/chiya_test")).not.toThrow();
    expect(() =>
      assertSafeTestDatabase("postgresql://u:p@127.0.0.1:5433/ephemeral_ci", {
        realDatabaseUri: "postgresql://u:p@host:5432/chiya_prod",
        allowTestSeed: "true",
      }),
    ).not.toThrow();
  });
});
