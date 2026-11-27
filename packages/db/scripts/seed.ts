import { createDb } from "../src/client";
import { DEMO_ACCOUNTS, seedDatabase } from "../src/seed";
import { describeDatabase, loadRootEnv } from "./env";

loadRootEnv();

const handle = createDb();
const password = process.env.DEMO_PASSWORD || "mentor-radar-demo";

console.info(`[seed] banco: ${describeDatabase()}`);
try {
  await handle.migrate();
  const started = Date.now();
  const summary = await seedDatabase(handle.db, {
    password,
    reset: true,
    log: (message) => console.info(`[seed] ${message}`),
  });
  console.info(`[seed] concluído em ${Date.now() - started}ms`, summary);
  console.info("[seed] contas demo (senha em DEMO_PASSWORD):");
  for (const [role, acc] of Object.entries(DEMO_ACCOUNTS))
    console.info(`  ${role.padEnd(8)} ${acc.email}`);
} catch (error) {
  console.error("[seed] falhou:", error);
  process.exitCode = 1;
} finally {
  await handle.close();
}
