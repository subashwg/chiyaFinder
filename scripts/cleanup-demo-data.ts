import { pathToFileURL } from "node:url";
import { DEMO_SHOP_NAMES } from "../src/lib/constants";
import { extractPgDatabaseName } from "../src/lib/test-db-guard";

export interface CleanupDoc {
  id: string | number;
  name?: string | null;
  slug?: string | null;
  addressText?: string | null;
  address?: string | null;
}

export interface CleanupPayloadClient {
  find: (args: {
    collection: "shops";
    limit: number;
    depth: number;
    overrideAccess: boolean;
  }) => Promise<{ docs: CleanupDoc[]; totalDocs: number }>;
  delete: (args: {
    collection: "shops";
    id: string | number;
    overrideAccess: boolean;
  }) => Promise<unknown>;
}

const DEMO_NAMES_LOWER = new Set(DEMO_SHOP_NAMES.map((n) => n.toLowerCase()));

export function isDemoShopRecord(doc: CleanupDoc): boolean {
  const name = typeof doc.name === "string" ? doc.name.trim().toLowerCase() : "";
  const slug = typeof doc.slug === "string" ? doc.slug.trim().toLowerCase() : "";
  const idStr = String(doc.id).toLowerCase();
  const address = `${doc.addressText ?? ""} ${doc.address ?? ""}`.toLowerCase();

  if (DEMO_NAMES_LOWER.has(name)) return true;
  if (address.includes("(sample)")) return true;
  if (slug.startsWith("demo_") || idStr.startsWith("demo_")) return true;
  return false;
}

export interface RunCleanupOptions {
  payload: CleanupPayloadClient;
  databaseUri: string;
  confirm: boolean;
  log?: (line: string) => void;
}

export interface CleanupSummary {
  databaseName: string;
  totalShops: number;
  matchedCount: number;
  deletedCount: number;
  dryRun: boolean;
  matched: Array<{ id: string | number; name: string }>;
}

export async function runCleanup({
  payload,
  databaseUri,
  confirm,
  log = console.log,
}: RunCleanupOptions): Promise<CleanupSummary> {
  const databaseName = extractPgDatabaseName(databaseUri) ?? "(unknown)";
  const result = await payload.find({
    collection: "shops",
    limit: 5000,
    depth: 0,
    overrideAccess: true,
  });

  const matched = result.docs.filter(isDemoShopRecord).map((d) => ({
    id: d.id,
    name: d.name ?? String(d.id),
  }));

  log(`Database: ${databaseName}`);
  log(`Total shop records in database: ${result.totalDocs}`);
  log(`Demo records matched: ${matched.length}`);
  log("IMPORTANT: Take a database backup (e.g. pg_dump) before deleting records.");

  for (const item of matched) {
    log(`  - [${item.id}] ${item.name}`);
  }

  if (!confirm) {
    log("Dry run complete. No records were deleted. Re-run with --confirm to delete these records.");
    return {
      databaseName,
      totalShops: result.totalDocs,
      matchedCount: matched.length,
      deletedCount: 0,
      dryRun: true,
      matched,
    };
  }

  let deletedCount = 0;
  for (const item of matched) {
    await payload.delete({
      collection: "shops",
      id: item.id,
      overrideAccess: true,
    });
    deletedCount += 1;
  }

  log(`Deleted ${deletedCount} demo shop record(s) from "${databaseName}".`);
  return {
    databaseName,
    totalShops: result.totalDocs,
    matchedCount: matched.length,
    deletedCount,
    dryRun: false,
    matched,
  };
}

async function main() {
  const databaseUri = process.env.DATABASE_URI?.trim() || process.env.TEST_DATABASE_URI?.trim() || "";
  if (!databaseUri) {
    console.error("Error: DATABASE_URI is not set.");
    process.exit(1);
  }
  const confirm = process.argv.includes("--confirm");
  const [{ getPayload }, { default: config }] = await Promise.all([
    import("payload"),
    import("../src/payload.config"),
  ]);
  const payload = await getPayload({ config });
  try {
    await runCleanup({
      payload: payload as unknown as CleanupPayloadClient,
      databaseUri,
      confirm,
    });
  } finally {
    await payload.destroy?.();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
