import { ArrowRight, CalendarCheck, Radar, Sparkles, Users } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DemoButtons } from "@/components/auth/demo-buttons";
import { Logo } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/primitives";
import { env } from "@/lib/env";
import { getActor, HOME_BY_ROLE } from "@/lib/session";

const FEATURES = [
  {
    icon: Radar,
    title: "Radar de risco explicável",
    text: "Score de 0 a 100 calculado por regras auditáveis — e o motivo em português: “sem check-in há 5 dias”, “Natureza caiu 60 pontos”.",
  },
  {
    icon: Sparkles,
    title: "Briefing pré-mentoria com IA",
    text: "Um clique antes do encontro: o que aconteceu, alertas, 3 perguntas e 3 ações sugeridas. Pronto em segundos, em streaming.",
  },
  {
    icon: CalendarCheck,
    title: "Plano semanal que se adapta",
    text: "Gerado a partir dos pontos fracos e da última nota, revisado e aprovado pelo mentor antes de chegar ao aluno.",
  },
  {
    icon: Users,
    title: "Visão da operação",
    text: "Carga por mentor, alunos sem encontro, evolução por área e redistribuição em um painel só.",
  },
];

export default async function Home() {
  const actor = await getActor();
  if (actor) redirect(HOME_BY_ROLE[actor.role]);

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Logo />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link href="/login" className={buttonClasses("outline", "sm")}>
            Entrar
          </Link>
        </div>
      </header>

      <main id="conteudo" className="mx-auto max-w-6xl px-6 pt-10 pb-20">
        <section className="grid items-center gap-12 lg:grid-cols-[1.2fr_1fr]">
          <div className="space-y-6">
            <p className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
              <span className="size-1.5 rounded-full bg-success" aria-hidden /> Proposta de produto
              · dados fictícios
            </p>
            <h1 className="text-4xl leading-[1.1] font-semibold tracking-tight sm:text-5xl">
              Escale a mentoria para o ENEM{" "}
              <span className="text-primary">sem perder o olhar individual.</span>
            </h1>
            <p className="max-w-xl text-lg text-muted-foreground">
              O Mentor Radar mostra quais alunos estão esfriando antes que desistam, prepara cada
              encontro em segundos e mantém o plano de estudos ajustado aos pontos fracos de cada
              um.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/login" className={buttonClasses("default", "lg")}>
                Ver a demonstração <ArrowRight aria-hidden />
              </Link>
              <a href="#como-funciona" className={buttonClasses("ghost", "lg")}>
                Como funciona
              </a>
            </div>
          </div>
          {env.NEXT_PUBLIC_DEMO_MODE && (
            <Card className="p-6">
              <p className="mb-1 font-semibold">Entre em 1 clique</p>
              <p className="mb-5 text-sm text-muted-foreground">
                Cada perfil mostra uma parte do produto.
              </p>
              <DemoButtons />
            </Card>
          )}
        </section>

        <section
          id="como-funciona"
          className="mt-24 grid gap-4 sm:grid-cols-2"
          aria-label="Funcionalidades"
        >
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <Card key={title} className="p-6">
              <div className="mb-4 flex size-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                <Icon className="size-5" aria-hidden />
              </div>
              <h2 className="mb-1.5 font-semibold">{title}</h2>
              <p className="text-sm text-muted-foreground">{text}</p>
            </Card>
          ))}
        </section>
      </main>
    </div>
  );
}
