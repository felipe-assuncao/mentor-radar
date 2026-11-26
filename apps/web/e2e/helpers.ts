import { expect, type Page } from "@playwright/test";

export async function demoLogin(page: Page, role: "student" | "mentor" | "admin") {
  await page.goto("/login");
  await page.getByTestId(`demo-${role}`).click();
  const home = { student: "/aluno", mentor: "/mentor", admin: "/coordenacao" }[role];
  await expect(page).toHaveURL(new RegExp(`${home}$`));
}
