import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./", import.meta.url)),
      "server-only": fileURLToPath(new URL("./test/stubs/server-only.ts", import.meta.url)),
    },
  },
  test: {
    include: ["**/*.test.ts"],
    exclude: ["node_modules", "e2e", ".next"],
    environment: "node",
    testTimeout: 20_000,
    hookTimeout: 60_000,
    env: {
      DATABASE_URL: "pglite:memory",
      BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret-123",
      ANTHROPIC_API_KEY: "",
    },
  },
});
