import { createDb } from "../src/client";
import { describeDatabase, loadRootEnv } from "./env";

loadRootEnv();

const handle = createDb();
const started = Date.now();
console.info(`[migrate] aplicando migrations em ${describeDatabase()}...`);
try {
  await handle.migrate();
  console.info(`[migrate] ok em ${Date.now() - started}ms`);
} catch (error) {
  console.error("[migrate] falhou:", error);
  process.exitCode = 1;
} finally {
  await handle.close();
}
