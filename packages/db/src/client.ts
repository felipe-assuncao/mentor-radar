import { existsSync, mkdirSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { migrate as migratePg } from "drizzle-orm/node-postgres/migrator";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import pg from "pg";
import * as schema from "./schema";

export type Schema = typeof schema;
export type Database = PgDatabase<PgQueryResultHKT, Schema>;

export interface DbHandle {
  db: Database;
  kind: "postgres" | "pglite";
  migrate: () => Promise<void>;
  close: () => Promise<void>;
}

export const DEFAULT_DATABASE_URL = "pglite:.data/pglite";

/** Pasta das migrations SQL. Resolvida só quando necessária (scripts e testes), nunca no bundle do Next. */
function migrationsFolder(): string {
  return (
    process.env.MIGRATIONS_DIR ?? resolve(dirname(fileURLToPath(import.meta.url)), "..", "drizzle")
  );
}

/** Sobe diretórios até achar a raiz do monorepo (onde fica o pnpm-workspace.yaml). */
function findRepoRoot(start = process.cwd()): string {
  let current = start;
  while (true) {
    if (existsSync(join(current, "pnpm-workspace.yaml"))) return current;
    const parent = dirname(current);
    if (parent === current) return start;
    current = parent;
  }
}

/**
 * O PGlite em arquivo precisa ser fechado antes de o processo sair; se for morto no meio,
 * o diretório de dados fica inconsistente. Aqui garantimos o fechamento em Ctrl+C / SIGTERM.
 */
function closeOnShutdown(client: PGlite) {
  let closing = false;
  const shutdown = (signal: NodeJS.Signals) => {
    if (closing) return;
    closing = true;
    client
      .close()
      .catch(() => undefined)
      .finally(() => process.kill(process.pid, signal));
  };
  for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, shutdown);
}

/**
 * Cria a conexão a partir de uma URL:
 * - `postgres://...`     → PostgreSQL de verdade (Docker, Kubernetes, gerenciado)
 * - `pglite:memory`      → PostgreSQL em WebAssembly, em memória (testes)
 * - `pglite:<caminho>`   → PostgreSQL em WebAssembly persistido em disco (dev sem Docker)
 */
/**
 * O driver `pg` já trata `sslmode=require` como `verify-full` (valida o certificado), mas avisa
 * que isso vai mudar. Escrever `verify-full` explicitamente mantém a segurança e tira o aviso.
 */
export function withExplicitSslMode(url: string): string {
  return url.replace(/([?&])sslmode=(?:require|prefer|verify-ca)(?=&|$)/, "$1sslmode=verify-full");
}

export function createDb(url: string = process.env.DATABASE_URL || DEFAULT_DATABASE_URL): DbHandle {
  if (url.startsWith("postgres://") || url.startsWith("postgresql://")) {
    const pool = new pg.Pool({
      connectionString: withExplicitSslMode(url),
      max: Number(process.env.DATABASE_POOL_SIZE ?? 10),
    });
    const db = drizzlePg(pool, { schema }) as unknown as Database;
    return {
      db,
      kind: "postgres",
      migrate: () =>
        migratePg(drizzlePg(pool, { schema }), { migrationsFolder: migrationsFolder() }),
      close: () => pool.end(),
    };
  }

  if (url.startsWith("pglite:")) {
    const target = url.slice("pglite:".length);
    let client: PGlite;
    if (target === "memory" || target === "") {
      client = new PGlite();
    } else {
      const path = isAbsolute(target) ? target : resolve(findRepoRoot(), target);
      mkdirSync(dirname(path), { recursive: true });
      client = new PGlite(path);
      closeOnShutdown(client);
    }
    const typed = drizzlePglite(client, { schema });
    return {
      db: typed as unknown as Database,
      kind: "pglite",
      migrate: () => migratePglite(typed, { migrationsFolder: migrationsFolder() }),
      close: () => client.close(),
    };
  }

  throw new Error(`DATABASE_URL não reconhecida: use postgres://... ou pglite:<caminho>`);
}

const globalForDb = globalThis as unknown as { __mentorRadarDb?: DbHandle };

/** Conexão compartilhada do processo (sobrevive ao hot reload do Next.js). */
export function getDbHandle(): DbHandle {
  if (!globalForDb.__mentorRadarDb) globalForDb.__mentorRadarDb = createDb();
  return globalForDb.__mentorRadarDb;
}

export function getDb(): Database {
  return getDbHandle().db;
}
