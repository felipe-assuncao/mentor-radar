import { createDb } from "../src/client";
import { resetDatabase } from "../src/seed";
import { loadRootEnv } from "./env";

loadRootEnv();

const handle = createDb();
try {
  await handle.migrate();
  await resetDatabase(handle.db);
  console.info("[reset] todas as tabelas foram esvaziadas");
} finally {
  await handle.close();
}
