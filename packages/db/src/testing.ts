import { createDb, type DbHandle } from "./client";

/** Banco PostgreSQL (PGlite) em memória, com todas as migrations aplicadas. Ideal para testes. */
export async function createTestDb(): Promise<DbHandle> {
  const handle = createDb("pglite:memory");
  await handle.migrate();
  return handle;
}
