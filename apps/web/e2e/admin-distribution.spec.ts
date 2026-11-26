import { expect, test } from "@playwright/test";
import { demoLogin } from "./helpers";

test("coordenação vê a operação e distribui um aluno novo", async ({ page }) => {
  await demoLogin(page, "admin");
  await expect(page.getByRole("heading", { name: "Visão geral da operação" })).toBeVisible();
  await expect(page.getByText("2 aluno(s) novo(s)")).toBeVisible();

  await page.getByRole("link", { name: "Distribuir agora" }).click();
  await expect(page).toHaveURL(/\/coordenacao\/distribuicao$/);

  const unassigned = page.getByTestId("assignment-row").filter({ hasText: "sem mentor" });
  await expect(unassigned).toHaveCount(2);

  const first = unassigned.first();
  await first.getByTestId("reassign-select").selectOption({ index: 1 });
  await first.getByTestId("reassign-save").click();
  await expect(unassigned).toHaveCount(1);

  await page.goto("/coordenacao");
  await expect(page.getByText("1 aluno(s) novo(s)")).toBeVisible();
});

test("visitante sem login é levado para a tela de entrada", async ({ page }) => {
  await page.goto("/mentor");
  await expect(page).toHaveURL(/\/login$/);
  const response = await page.request.get("/api/v1/me");
  expect(response.status()).toBe(401);
});
