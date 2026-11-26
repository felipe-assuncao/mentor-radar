import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const baseURL = `http://localhost:${PORT}`;

/**
 * E2E dos fluxos principais contra o build de produção (`next build` antes).
 * Cada execução recria um banco PGlite próprio (.data/e2e) com o seed, então os testes
 * são reprodutíveis e não tocam no banco de desenvolvimento. Sem chave de IA → modo demo.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1, // os fluxos alteram o mesmo banco
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL,
    locale: "pt-BR",
    timezoneId: "America/Fortaleza",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      // Localmente usa o Chrome instalado; no CI, o Chromium do Playwright.
      use: { ...devices["Desktop Chrome"], channel: process.env.CI ? undefined : "chrome" },
    },
    {
      name: "mobile",
      testMatch: /student-.*\.spec\.ts/,
      use: { ...devices["Pixel 7"], channel: process.env.CI ? undefined : "chrome" },
    },
  ],
  webServer: {
    command: `node --import tsx ../../packages/db/scripts/seed.ts && node ../../node_modules/next/dist/bin/next start -p ${PORT}`,
    url: `${baseURL}/api/ready`,
    timeout: 120_000,
    reuseExistingServer: false,
    stdout: "pipe",
    env: {
      DATABASE_URL: "pglite:.data/e2e",
      BETTER_AUTH_URL: baseURL,
      BETTER_AUTH_SECRET: "e2e-secret-e2e-secret-e2e-secret-12345",
      DEMO_PASSWORD: "mentor-radar-demo",
      NEXT_PUBLIC_DEMO_MODE: "true",
      ANTHROPIC_API_KEY: "",
      LOG_LEVEL: "warn",
    },
  },
});
