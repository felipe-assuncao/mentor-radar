import { expect, test } from "@playwright/test";
import { demoLogin } from "./helpers";

test("aluno faz o check-in do dia em poucos toques", async ({ page }) => {
  await demoLogin(page, "student");
  await expect(page.getByRole("heading", { name: "Olá, Ana!" })).toBeVisible();

  await page.goto("/aluno/checkin");
  // Se o check-in de hoje já existe (outra execução), o formulário vem preenchido: limpa as matérias.
  const selected = page.locator('button[aria-pressed="true"]');
  while ((await selected.count()) > 0) await selected.first().click();

  await page.getByRole("button", { name: "Química (foco)" }).click();
  await page.getByRole("button", { name: "Mais 15 minutos de Química" }).click();
  await page.getByRole("button", { name: "Biologia", exact: true }).click();
  await expect(page.getByText("Total: 2h15")).toBeVisible();

  await page.getByLabel("Questões feitas").fill("30");
  await page.getByLabel("Questões certas").fill("24");
  await page.getByRole("radio", { name: "Bom" }).click();
  await page.getByLabel(/Quer contar algo/).fill("Estequiometria finalmente fez sentido.");
  await page.getByRole("button", { name: /(Salvar|Atualizar) check-in/ }).click();

  await expect(page.getByText("Check-in registrado!")).toBeVisible();
  await page.getByRole("link", { name: "Ver minha evolução" }).click();
  await expect(page).toHaveURL(/\/aluno$/);
  // Com o check-in de hoje feito, o aviso "você ainda não fez o check-in" some.
  await expect(page.getByText("Você ainda não fez o check-in de hoje")).toHaveCount(0);
});

test("aluno não acessa páginas de mentor ou coordenação", async ({ page }) => {
  await demoLogin(page, "student");
  await page.goto("/coordenacao");
  await expect(page).toHaveURL(/\/aluno$/);
  const response = await page.request.get("/api/v1/radar");
  expect(response.status()).toBe(403);
});
