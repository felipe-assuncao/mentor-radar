import { expect, test } from "@playwright/test";
import { demoLogin } from "./helpers";

test("aluno registra um simulado pelos acertos e vê a estimativa da nota TRI", async ({ page }) => {
  await demoLogin(page, "student");
  await page.goto("/aluno/simulados");

  await expect(page.getByRole("radio", { name: "Por acertos" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await page.getByLabel("Linguagens", { exact: true }).fill("32");
  // A estimativa aparece enquanto o aluno digita, com a faixa provável.
  await expect(page.getByText(/TRI ≈ \d{3} \(\d{3}–\d{3}\)/).first()).toBeVisible();
  await page.getByLabel("Humanas", { exact: true }).fill("35");
  await page.getByLabel("Natureza", { exact: true }).fill("24");
  await page.getByLabel("Matemática", { exact: true }).fill("28");
  await page.getByLabel("Redação", { exact: true }).fill("880");
  await page.getByRole("button", { name: "Registrar simulado" }).click();

  await expect(
    page.getByText(/Simulado registrado — média \d+ \(estimada pelos acertos\)/),
  ).toBeVisible();
  await expect(page.getByRole("cell", { name: /32\/45/ }).first()).toBeVisible();

  // Nada da página pode vazar para os lados (no celular, a tabela rola dentro do card).
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("aluno também pode registrar a nota TRI que o simulado informou", async ({ page }) => {
  await demoLogin(page, "student");
  await page.goto("/aluno/simulados");

  await page.getByRole("radio", { name: "Nota TRI" }).click();
  for (const [area, score] of [
    ["Linguagens", "640"],
    ["Humanas", "655"],
    ["Natureza", "610"],
    ["Matemática", "720"],
    ["Redação", "860"],
  ] as const) {
    await page.getByLabel(area, { exact: true }).fill(score);
  }
  await page.getByRole("button", { name: "Registrar simulado" }).click();
  await expect(page.getByText("Simulado registrado — média 697.")).toBeVisible();
});
