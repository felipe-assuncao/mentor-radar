import { defineConfig } from "drizzle-kit";

// As migrations são geradas a partir do schema TypeScript e versionadas no git.
// `generate` não precisa de banco; a aplicação é feita por scripts/migrate.ts.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema.ts",
  out: "./drizzle",
  strict: true,
  verbose: true,
});
