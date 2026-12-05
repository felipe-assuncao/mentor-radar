import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { demoLogin } from "./helpers";

/**
 * Acessibilidade automática (axe-core, regras WCAG 2.1 A e AA) nas telas principais,
 * nos temas claro e escuro. Falha só em problemas "serious" e "critical".
 */
async function expectAccessible(page: Page, label: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const blocking = results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => ({
      regra: v.id,
      impacto: v.impact,
      elementos: v.nodes.slice(0, 3).map((n) => n.target.join(" ")),
    }));
  expect.soft(blocking, `${label}: ${JSON.stringify(blocking, null, 2)}`).toEqual([]);
}

for (const scheme of ["light", "dark"] as const) {
  test.describe(`acessibilidade (tema ${scheme === "light" ? "claro" : "escuro"})`, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
    });

    test("página inicial e login", async ({ page }) => {
      await page.goto("/");
      await expectAccessible(page, "página inicial");
      await page.goto("/login");
      await expectAccessible(page, "login");
    });

    test("telas do aluno", async ({ page }) => {
      await demoLogin(page, "student");
      await expectAccessible(page, "início do aluno");
      for (const path of ["/aluno/checkin", "/aluno/plano", "/aluno/simulados"] as const) {
        await page.goto(path);
        await expectAccessible(page, path);
      }
    });

    test("telas do mentor", async ({ page }) => {
      await demoLogin(page, "mentor");
      await expectAccessible(page, "radar do mentor");
      await page.locator('a[href^="/mentor/alunos/"]').first().click();
      await expect(page).toHaveURL(/\/mentor\/alunos\//);
      await expectAccessible(page, "ficha do aluno");
    });

    test("telas da coordenação", async ({ page }) => {
      await demoLogin(page, "admin");
      await expectAccessible(page, "visão geral");
      for (const path of [
        "/coordenacao/radar",
        "/coordenacao/mentores",
        "/coordenacao/distribuicao",
      ] as const) {
        await page.goto(path);
        await expectAccessible(page, path);
      }
    });
  });
}
