export function extractPgDatabaseName(connectionString: string): string | null {
  try {
    const parsed = new URL(connectionString);
    const db = parsed.pathname.replace(/^\/+/, "").trim();
    return db || null;
  } catch {
    return null;
  }
}

export interface TestDbGuardOptions {
  realDatabaseUri?: string;
  allowTestSeed?: string;
}

/**
 * Refuses to run test seeding unless the database name contains "test"
 * OR ALLOW_TEST_SEED=true is explicitly set with a connection string distinct from DATABASE_URI.
 */
export function assertSafeTestDatabase(connectionString: string | undefined, opts: TestDbGuardOptions = {}): void {
  if (!connectionString || !connectionString.trim()) {
    throw new Error("Refusing to seed: TEST_DATABASE_URI is empty.");
  }
  const dbName = extractPgDatabaseName(connectionString);
  if (!dbName) {
    throw new Error("Refusing to seed: could not parse database name from connection string.");
  }

  if (opts.realDatabaseUri && opts.realDatabaseUri.trim() === connectionString.trim() && !/test/i.test(dbName)) {
    throw new Error(`Refusing to seed against DATABASE_URI ("${dbName}").`);
  }

  const hasTestInName = /test/i.test(dbName);
  const explicitOverride = opts.allowTestSeed === "true" && (!opts.realDatabaseUri || opts.realDatabaseUri.trim() !== connectionString.trim());

  if (!hasTestInName && !explicitOverride) {
    throw new Error(
      `Refusing to seed database "${dbName}": database name must contain "test" (or set ALLOW_TEST_SEED=true with a dedicated test connection string).`,
    );
  }
}
