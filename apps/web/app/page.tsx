import { ArrowDown, ArrowRight, Radar, Smartphone, Sparkles, Users } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DemoButtons } from "@/components/auth/demo-buttons";
import { Logo } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/primitives";
import { env } from "@/lib/env";
import { getActor, HOME_BY_ROLE } from "@/lib/session";

const STEPS = [
  {
    icon: Smartphone,
    title: "O aluno registra o dia",
    text: "Check-in de 30 segundos no celular: horas de estudo, matérias, questões feitas e humor. Funciona até sem internet.",
  },
  {
    icon: Radar,
    title: "O radar aponta quem precisa de atenção",
    text: "Regras auditáveis transformam os sinais em um score de 0 a 100, com o motivo em português: “sem check-in há 5 dias”, “Natureza caiu 60 pontos”.",
  },
  {
    icon: Sparkles,
    title: "O mentor chega preparado",
    text: "Um clique antes do encontro gera o briefing com IA: o que aconteceu, alertas, perguntas e ações sugeridas. O plano da semana se ajusta aos pontos fracos e só chega ao aluno depois da aprovação do mentor.",
  },
  {
    icon: Users,
    title: "A coordenação enxerga a operação",
    text: "Carga por mentor, alunos sem encontro, evolução por área e redistribuição de alunos em um painel só.",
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
              <a href="#como-funciona" className={buttonClasses("outline", "lg", "gap-2")}>
                Como funciona <ArrowDown aria-hidden />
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
          className="mt-24 scroll-mt-8"
          aria-labelledby="como-funciona-titulo"
        >
          <div className="mb-8 max-w-2xl space-y-2">
            <p className="text-sm font-medium text-primary">Como funciona</p>
            <h2
              id="como-funciona-titulo"
              className="text-2xl font-semibold tracking-tight sm:text-3xl"
            >
              Do check-in do aluno à decisão do mentor, em quatro passos
            </h2>
            <p className="text-muted-foreground">
              Cada perfil tem a sua tela: o aluno no celular, o mentor no radar e a coordenação no
              painel da operação.
            </p>
          </div>
          <ol className="grid gap-4 sm:grid-cols-2">
            {STEPS.map(({ icon: Icon, title, text }, index) => (
              <li key={title}>
                <Card className="h-full p-6">
                  <div className="mb-4 flex items-center gap-3">
                    <div className="flex size-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                      <Icon className="size-5" aria-hidden />
                    </div>
                    <span className="text-sm font-medium text-muted-foreground">
                      Passo {index + 1}
                    </span>
                  </div>
                  <h3 className="mb-1.5 font-semibold">{title}</h3>
                  <p className="text-sm text-muted-foreground">{text}</p>
                </Card>
              </li>
            ))}
          </ol>
          <div className="mt-10 flex justify-center">
            <Link href="/login" className={buttonClasses("default", "lg")}>
              Ver a demonstração <ArrowRight aria-hidden />
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
