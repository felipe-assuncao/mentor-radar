import { expect, test, type Page } from "@playwright/test";
import { demoLogin } from "./helpers";

/**
 * Gera as imagens do README (docs/screenshots). Não roda nos testes normais.
 *   SCREENSHOTS=1 pnpm --filter @mentor-radar/web exec playwright test screenshots --project=chromium
 */
test.skip(!process.env.SCREENSHOTS, "só para gerar as imagens do README");
test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });

const OUT = "../../docs/screenshots";

async function shot(page: Page, name: string, fullPage = false) {
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage });
}

test("telas para o README", async ({ page, browser }) => {
  await page.goto("/");
  await shot(page, "01-landing");

  await demoLogin(page, "mentor");
  await shot(page, "02-mentor-radar");

  await page.getByTestId("radar-row").first().click();
  await page.getByTestId("prepare-meeting").click();
  await expect(page.getByTestId("briefing-content").getByText("Ações recomendadas")).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByText(/pronto em/)).toBeVisible({ timeout: 20_000 });
  await shot(page, "03-mentor-briefing");

  await page.context().clearCookies();
  await demoLogin(page, "student");
  await shot(page, "04-aluno-inicio");
  await page.goto("/aluno/checkin");
  await shot(page, "05-aluno-checkin");

  await page.context().clearCookies();
  await demoLogin(page, "admin");
  await shot(page, "06-coordenacao");

  // Tema escuro + celular
  const mobile = await browser.newContext({
    baseURL: test.info().project.use.baseURL,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    colorScheme: "dark",
  });
  const phone = await mobile.newPage();
  await demoLogin(phone, "student");
  await shot(phone, "07-aluno-celular-escuro");
  await mobile.close();
});
