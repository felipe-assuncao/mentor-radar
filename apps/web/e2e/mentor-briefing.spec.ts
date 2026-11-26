import { expect, test } from "@playwright/test";
import { demoLogin } from "./helpers";

test("mentor vê o radar, prepara o encontro com IA e aprova o plano", async ({ page }) => {
  await demoLogin(page, "mentor");

  const rows = page.getByTestId("radar-row");
  await expect(rows.first()).toBeVisible();
  expect(await rows.count()).toBeGreaterThanOrEqual(15);
  // O primeiro aluno do radar é o de maior risco.
  await expect(rows.first().getByText("Em risco")).toBeVisible();

  await rows.first().click();
  await expect(page.getByRole("heading", { name: "Por que este score?" })).toBeVisible();

  await page.getByTestId("prepare-meeting").click();
  const briefing = page.getByTestId("briefing-content");
  await expect(briefing.getByText("Perguntas sugeridas")).toBeVisible({ timeout: 20_000 });
  await expect(briefing.getByText("Ações recomendadas")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/Modo demo|Gerado pela IA|Em cache/)).toBeVisible({
    timeout: 20_000,
  });

  await page.getByTestId("generate-plan").click();
  await expect(page.getByTestId("draft-items").locator("li").first()).toBeVisible();
  await page.getByTestId("approve-plan").click();
  await expect(page.getByText("Plano aprovado e liberado para o aluno.")).toBeVisible();
  await expect(page.getByText("Aprovado", { exact: true })).toBeVisible();
});

test("mentor registra o encontro com tarefas extraídas das anotações", async ({ page }) => {
  await demoLogin(page, "mentor");
  await page.getByTestId("radar-row").nth(1).click();

  await page
    .getByLabel("Anotações do encontro")
    .fill(
      "Conversamos sobre o simulado. Combinamos: refazer as questões erradas de Química até amanhã; enviar a redação nova na sexta.",
    );
  await page.getByTestId("extract-actions").click();
  await expect(page.getByText(/tarefa\(s\) extraída\(s\)/)).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Tarefa" }).first()).toHaveValue(
    /Refazer as questões erradas/,
  );

  await page.getByRole("button", { name: "Salvar encontro" }).click();
  await expect(
    page.getByText("Encontro registrado. O risco do aluno já foi recalculado."),
  ).toBeVisible();
});

test("mentor não abre a ficha de aluno de outro mentor", async ({ page }) => {
  await demoLogin(page, "mentor");
  // Para o mentor, o filtro por outro mentor é ignorado: ele só recebe a própria carteira.
  const own = (await (await page.request.get("/api/v1/radar")).json()) as { studentId: string }[];
  const tryOther = (await (
    await page.request.get("/api/v1/radar?mentorId=seed-mentor-2")
  ).json()) as { studentId: string }[];
  expect(tryOther.map((r) => r.studentId).sort()).toEqual(own.map((r) => r.studentId).sort());

  // E a coordenação não é acessível para o mentor.
  expect((await page.request.get("/api/v1/admin/overview")).status()).toBe(403);
});
