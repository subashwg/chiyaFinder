import { describe, expect, it } from "vitest";
import { assertSafeTestDatabase } from "@/lib/test-db-guard";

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
