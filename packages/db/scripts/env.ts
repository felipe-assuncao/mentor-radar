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
