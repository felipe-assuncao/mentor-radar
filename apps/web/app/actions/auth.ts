"use server";

import { DEMO_ACCOUNTS } from "@mentor-radar/db/seed";
import type { Role } from "@mentor-radar/shared";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { HOME_BY_ROLE } from "@/lib/session";

const DEMO_BY_ROLE: Record<Role, string> = {
  student: DEMO_ACCOUNTS.student.email,
  mentor: DEMO_ACCOUNTS.mentor.email,
  admin: DEMO_ACCOUNTS.admin.email,
};

/** Login instantâneo nas contas demo. A senha fica no servidor; o navegador só escolhe o papel. */
export async function demoLoginAction(role: Role): Promise<{ error: string } | never> {
  if (!env.NEXT_PUBLIC_DEMO_MODE) return { error: "Modo demo desativado." };
  try {
    await auth.api.signInEmail({
      body: { email: DEMO_BY_ROLE[role], password: env.DEMO_PASSWORD },
      headers: await headers(),
    });
  } catch (error) {
    logger.error({ err: error }, "falha no login demo");
    return { error: "Contas demo indisponíveis. Rode `pnpm db:seed` e tente de novo." };
  }
  redirect(HOME_BY_ROLE[role]);
}

export async function signOutAction() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/login");
}
