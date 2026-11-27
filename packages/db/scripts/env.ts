import { existsSync } from "node:fs";
import { dirname, join } from "node:path";

/** Carrega o .env da raiz do monorepo (se existir) antes de abrir o banco. */
export function loadRootEnv() {
  let dir = process.cwd();
  while (true) {
    const candidate = join(dir, ".env");
    if (existsSync(candidate)) {
      process.loadEnvFile(candidate);
      return;
    }
    if (existsSync(join(dir, "pnpm-workspace.yaml"))) return;
    const parent = dirname(dir);
    if (parent === dir) return;
    dir = parent;
  }
}

/**
 * Diz em qual banco o script vai gravar, sem mostrar usuário nem senha.
 * Evita rodar o seed no banco errado (ex.: no PGlite local achando que era o Neon).
 */
export function describeDatabase(url = process.env.DATABASE_URL): string {
  if (!url || url.startsWith("pglite:")) {
    const where = url?.slice("pglite:".length) || ".data/pglite";
    return `PGlite local (${where === "memory" ? "em memória" : where})`;
  }
  try {
    const { hostname, pathname } = new URL(url);
    return `PostgreSQL em ${hostname}${pathname}`;
  } catch {
    return "PostgreSQL (URL não reconhecida)";
  }
}
