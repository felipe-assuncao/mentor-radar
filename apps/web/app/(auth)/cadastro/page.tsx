import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CredentialsForm } from "@/components/auth/credentials-form";
import { getActor, HOME_BY_ROLE } from "@/lib/session";

export const metadata: Metadata = { title: "Criar conta" };

export default async function SignupPage() {
  const actor = await getActor();
  if (actor) redirect(HOME_BY_ROLE[actor.role]);
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Criar conta de aluno</h1>
        <p className="text-sm text-muted-foreground">
          Depois do cadastro, você define seu objetivo e a coordenação escolhe o seu mentor.
        </p>
      </div>
      <CredentialsForm mode="signup" />
    </div>
  );
}
