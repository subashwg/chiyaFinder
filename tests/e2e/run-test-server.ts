import { spawn, type ChildProcess } from "node:child_process";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { assertSafeTestDatabase } from "../../src/lib/test-db-guard";
import { seedTestDatabase } from "./test-seed";

const PORT = Number(process.env.E2E_PORT) || 3100;
const PGLITE_PORT = Number(process.env.E2E_PG_PORT) || 5439;

async function main() {
  let socketServer: PGLiteSocketServer | null = null;
  let testDbUri = process.env.TEST_DATABASE_URI?.trim() || "";

  if (!testDbUri) {
    const db = new PGlite();
    await db.waitReady;
    socketServer = new PGLiteSocketServer({
      db,
      host: "127.0.0.1",
      port: PGLITE_PORT,
      maxConnections: 32,
    });
    await socketServer.start();
    testDbUri = `postgresql://postgres:postgres@127.0.0.1:${PGLITE_PORT}/chiya_e2e_test`;
  }

  assertSafeTestDatabase(testDbUri, {
    realDatabaseUri: process.env.DATABASE_URI,
    allowTestSeed: process.env.ALLOW_TEST_SEED || "true",
  });

  process.env.TEST_DATABASE_URI = testDbUri;
  process.env.ALLOW_TEST_SEED = "true";
  process.env.PAYLOAD_SECRET = process.env.PAYLOAD_SECRET || "chiya-e2e-test-secret";

  const [{ getPayload }, { default: config }] = await Promise.all([
    import("payload"),
    import("../../src/payload.config"),
  ]);

  const payload = await getPayload({ config });
  await seedTestDatabase(payload);
  await payload.db?.destroy?.();

  const nextArgs = ["next", "start", "-p", String(PORT)];
  const child: ChildProcess = spawn(process.platform === "win32" ? "npx.cmd" : "npx", nextArgs, {
    stdio: "inherit",
    shell: process.platform === "win32",
    env: {
      ...process.env,
      TEST_DATABASE_URI: testDbUri,
      ALLOW_TEST_SEED: "true",
      PAYLOAD_SECRET: process.env.PAYLOAD_SECRET,
      RATE_LIMIT_PER_MINUTE: "1000",
    },
  });

  const shutdown = async () => {
    child.kill("SIGTERM");
    if (socketServer) {
      await socketServer.stop().catch(() => {});
    }
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  child.on("exit", async (code) => {
    if (socketServer) {
      await socketServer.stop().catch(() => {});
    }
    process.exit(code ?? 0);
  });
}

main().catch((err) => {
  console.error("[e2e-server] fatal:", err);
  process.exit(1);
});
