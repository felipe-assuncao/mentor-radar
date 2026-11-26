import "server-only";
import { redirect } from "next/navigation";
import { requireContext } from "./session";
import { getStudentProfile } from "./services/students";

/** Contexto de uma página do aluno. Quem ainda não completou o onboarding é levado até ele. */
export async function studentPage() {
  const ctx = await requireContext("student");
  const profile = await getStudentProfile(ctx);
  if (!profile.onboarded) redirect("/aluno/onboarding");
  return { ctx, profile };
}
