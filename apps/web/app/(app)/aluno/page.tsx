import { formatMinutes } from "@mentor-radar/core";
import { ArrowRight, CalendarCheck, ClipboardList, Flame, Target, TrendingUp } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Heatmap } from "@/components/charts/heatmap";
import { ScoresChart } from "@/components/charts/scores-chart";
import { PlanChecklist } from "@/components/student/plan-checklist";
import { buttonClasses } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  PageHeader,
  StatCard,
} from "@/components/ui/primitives";
import { getTodayCheckin } from "@/lib/services/checkins";
import { listMeetings } from "@/lib/services/meetings";
import { getPlan } from "@/lib/services/plans";
import { getEvolution } from "@/lib/services/students";
import { studentPage } from "@/lib/student-page";
import { formatLongDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Início" };

export default async function StudentHome() {
  const { ctx, profile } = await studentPage();
  const [evolution, plan, checkedInToday, meetings] = await Promise.all([
    getEvolution(ctx),
    getPlan(ctx),
    getTodayCheckin(ctx),
    listMeetings(ctx, undefined, 3),
  ]);
  const firstName = profile.name.split(" ")[0];
  const openTasks = meetings
    .flatMap((m) => m.tasks.filter((t) => !t.done && t.owner === "student"))
    .slice(0, 4);
  const todayItems = plan?.items.filter((i) => i.date === ctx.today) ?? [];

  return (
    <>
      <PageHeader
        eyebrow={formatLongDate(ctx.today)}
        title={`Olá, ${firstName}!`}
        description={
          profile.mentor
            ? `Rumo a ${profile.targetCourse} na ${profile.targetUniversity}. Seu mentor: ${profile.mentor.name}.`
            : "Em breve a coordenação vai apresentar o seu mentor."
        }
      />

      {!checkedInToday && (
        <Card className="mb-6 flex flex-col gap-4 border-primary/40 bg-accent/50 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <CalendarCheck className="size-5" aria-hidden />
            </div>
            <div>
              <p className="font-medium">Você ainda não fez o check-in de hoje</p>
              <p className="text-sm text-muted-foreground">
                Leva menos de 30 segundos e mantém sua sequência.
              </p>
            </div>
          </div>
          <Link href="/aluno/checkin" className={buttonClasses("default")}>
            Fazer check-in <ArrowRight aria-hidden />
          </Link>
        </Card>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Sequência"
          value={`${evolution.streak} ${evolution.streak === 1 ? "dia" : "dias"}`}
          hint="dias seguidos com check-in"
          icon={<Flame />}
          tone={evolution.streak >= 3 ? "success" : "default"}
        />
        <StatCard
          label="Estudo · 7 dias"
          value={formatMinutes(evolution.last7.minutes)}
          hint={`${formatMinutes(evolution.last7.minutes / 7)} por dia em média`}
          icon={<CalendarCheck />}
        />
        <StatCard
          label="Questões · 7 dias"
          value={evolution.last7.questions}
          hint={
            evolution.last7.accuracy === null
              ? "sem questões registradas"
              : `${Math.round(evolution.last7.accuracy * 100)}% de acerto`
          }
          icon={<TrendingUp />}
        />
        <StatCard
          label="Último simulado"
          value={evolution.latestAverage ?? "—"}
          hint={
            evolution.gapToTarget === null
              ? "registre um simulado"
              : evolution.gapToTarget <= 0
                ? `acima da meta de ${evolution.targetScore}!`
                : `faltam ${evolution.gapToTarget} para ${evolution.targetScore}`
          }
          icon={<Target />}
          tone={
            evolution.gapToTarget !== null && evolution.gapToTarget <= 0 ? "success" : "default"
          }
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3 [&>*]:min-w-0">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Evolução nos simulados</CardTitle>
            <CardDescription>Clique nas áreas para mostrar ou esconder.</CardDescription>
          </CardHeader>
          <CardContent>
            <ScoresChart data={evolution.scoresOverTime} target={evolution.targetScore} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Hoje no plano</CardTitle>
            <CardDescription>
              {todayItems.length
                ? `${todayItems.filter((i) => i.done).length} de ${todayItems.length} feitas · `
                : ""}
              <Link href="/aluno/plano" className="font-medium text-primary hover:underline">
                ver semana
              </Link>
            </CardDescription>
          </CardHeader>
          <CardContent>
            {plan ? (
              todayItems.length ? (
                <PlanChecklist
                  items={plan.items}
                  today={ctx.today}
                  interactive
                  onlyDate={ctx.today}
                  showProgress={false}
                />
              ) : (
                <p className="text-sm text-muted-foreground">
                  Nenhuma tarefa para hoje. Aproveite para revisar!
                </p>
              )
            ) : (
              <EmptyState
                icon={<ClipboardList />}
                title="Sem plano aprovado"
                description="Seu mentor ainda não aprovou o plano desta semana."
              />
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Constância</CardTitle>
            <CardDescription>
              Cada quadrado é um dia; quanto mais escuro, mais tempo de estudo.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Heatmap data={evolution.heatmap} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Combinados com o mentor</CardTitle>
            <CardDescription>
              {meetings[0]
                ? `Último encontro em ${meetings[0].date.split("-").reverse().join("/")}`
                : "Nenhum encontro ainda"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {openTasks.length ? (
              <ul className="space-y-2.5">
                {openTasks.map((t) => (
                  <li key={t.id} className="flex items-start gap-2 text-sm">
                    <span
                      className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary"
                      aria-hidden
                    />
                    {t.title}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Nenhum combinado em aberto.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
