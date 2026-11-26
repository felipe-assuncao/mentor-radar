import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CredentialsForm } from "@/components/auth/credentials-form";
import { DemoButtons } from "@/components/auth/demo-buttons";
import { env } from "@/lib/env";
import { getActor, HOME_BY_ROLE } from "@/lib/session";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage() {
  const actor = await getActor();
  if (actor) redirect(HOME_BY_ROLE[actor.role]);

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Entrar no Mentor Radar</h1>
        <p className="text-sm text-muted-foreground">
          {env.NEXT_PUBLIC_DEMO_MODE
            ? "Explore a demonstração com um clique ou entre com sua conta."
            : "Entre com sua conta."}
        </p>
      </div>

      {env.NEXT_PUBLIC_DEMO_MODE && (
        <section aria-labelledby="demo-title" className="space-y-3">
          <h2
            id="demo-title"
            className="text-xs font-medium tracking-wide text-muted-foreground uppercase"
          >
            Demonstração · dados fictícios
          </h2>
          <DemoButtons />
        </section>
      )}

      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" /> ou com e-mail{" "}
        <span className="h-px flex-1 bg-border" />
      </div>

      <CredentialsForm mode="login" />
    </div>
  );
}
