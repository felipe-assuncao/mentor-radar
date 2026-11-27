import { addDays, formatMinutes, startOfWeek } from "@mentor-radar/core";
import { MOOD_LABELS, SUBJECT_LABELS } from "@mentor-radar/shared";
import { ArrowLeft, CalendarCheck, Flame, Target, TrendingUp } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Heatmap } from "@/components/charts/heatmap";
import { ScoresChart } from "@/components/charts/scores-chart";
import { BriefingPanel } from "@/components/mentor/briefing-panel";
import { MeetingForm } from "@/components/mentor/meeting-form";
import { PlanManager } from "@/components/mentor/plan-manager";
import { RiskBadge, RiskReasons } from "@/components/risk";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
  StatCard,
} from "@/components/ui/primitives";
import { AppError } from "@/lib/errors";
import { listCheckins } from "@/lib/services/checkins";
import { listMeetings } from "@/lib/services/meetings";
import { getMentorPlans } from "@/lib/services/plans";
import { getEvolution, getStudentProfile } from "@/lib/services/students";
import { requireContext } from "@/lib/session";
import { formatDate, formatWeekday } from "@/lib/utils";

export const metadata: Metadata = { title: "Ficha do aluno" };

export default async function StudentDetailPage({ params }: PageProps<"/mentor/alunos/[id]">) {
  const { id } = await params;
  const ctx = await requireContext("mentor", "admin");

  let data;
  try {
    data = await Promise.all([
      getStudentProfile(ctx, id),
      getEvolution(ctx, id),
      getMentorPlans(ctx, id),
      listMeetings(ctx, id, 5),
      listCheckins(ctx, id, 7),
    ]);
  } catch (error) {
    // Aluno inexistente ou fora da carteira: não revelamos qual dos dois.
    if (error instanceof AppError && (error.status === 403 || error.status === 404)) notFound();
    throw error;
  }
  const [profile, evolution, plans, meetings, checkins] = data;
  const backHref = ctx.actor.role === "admin" ? "/coordenacao/radar" : "/mentor";

  return (
    <>
      <Link
        href={backHref}
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden /> Voltar ao radar
      </Link>
      <PageHeader
        title={profile.name}
        description={`${profile.targetCourse ?? "Objetivo não definido"} · ${profile.targetUniversity ?? "—"} · meta ${profile.targetScore ?? "—"}${profile.mentor ? ` · mentor: ${profile.mentor.name}` : ""}`}
        actions={<RiskBadge risk={evolution.risk} />}
      />

      <div className="grid gap-6 lg:grid-cols-3 [&>*]:min-w-0">
        <div className="space-y-6 lg:col-span-2">
          <BriefingPanel studentId={id} studentName={profile.name} />

          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <StatCard label="Sequência" value={`${evolution.streak}d`} icon={<Flame />} />
            <StatCard
              label="Estudo · 7d"
              value={formatMinutes(evolution.last7.minutes)}
              icon={<CalendarCheck />}
            />
            <StatCard
              label="Acerto · 7d"
              value={
                evolution.last7.accuracy === null
                  ? "—"
                  : `${Math.round(evolution.last7.accuracy * 100)}%`
              }
              hint={`${evolution.last7.questions} questões`}
              icon={<TrendingUp />}
            />
            <StatCard
              label="Média atual"
              value={evolution.latestAverage ?? "—"}
              hint={
                evolution.gapToTarget === null
                  ? undefined
                  : evolution.gapToTarget > 0
                    ? `faltam ${evolution.gapToTarget}`
                    : "acima da meta"
              }
              icon={<Target />}
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Simulados</CardTitle>
            </CardHeader>
            <CardContent>
              <ScoresChart
                data={evolution.scoresOverTime}
                target={evolution.targetScore}
                height={240}
              />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Por que este score?</CardTitle>
              <CardDescription>
                Regras determinísticas — cada fator soma pontos de 0 a 100.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <RiskReasons risk={evolution.risk} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Últimos check-ins</CardTitle>
            </CardHeader>
            <CardContent>
              {checkins.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nenhum check-in nos últimos 90 dias.
                </p>
              ) : (
                <ul className="space-y-3">
                  {checkins.map((c) => (
                    <li key={c.id} className="space-y-1 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium capitalize">{formatWeekday(c.date)}</span>
                        <Badge tone={c.mood <= 2 ? "danger" : c.mood === 3 ? "neutral" : "success"}>
                          {MOOD_LABELS[c.mood]}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {formatMinutes(c.totalMinutes)} ·{" "}
                        {c.subjects.map((s) => SUBJECT_LABELS[s.subject]).join(", ") ||
                          "sem matérias"}{" "}
                        · {c.questionsDone} questões
                      </p>
                      {c.note && <p className="text-xs italic text-muted-foreground">“{c.note}”</p>}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <section className="mt-8 space-y-4" aria-labelledby="plano-title">
        <h2 id="plano-title" className="text-lg font-semibold">
          Plano de estudos
        </h2>
        <PlanManager
          studentId={id}
          current={plans.current}
          next={plans.next}
          today={ctx.today}
          nextWeekStart={addDays(startOfWeek(ctx.today), 7)}
        />
      </section>

      <section className="mt-8 grid gap-6 lg:grid-cols-2 [&>*]:min-w-0" aria-label="Encontros">
        <Card>
          <CardHeader>
            <CardTitle>Registrar encontro de hoje</CardTitle>
          </CardHeader>
          <CardContent>
            <MeetingForm studentId={id} today={ctx.today} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Histórico de encontros</CardTitle>
          </CardHeader>
          <CardContent>
            {meetings.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum encontro registrado ainda.</p>
            ) : (
              <ol className="relative space-y-5 border-l pl-5">
                {meetings.map((m) => (
                  <li key={m.id} className="relative">
                    <span
                      className="absolute top-1.5 -left-[25px] size-2.5 rounded-full border-2 border-card bg-primary"
                      aria-hidden
                    />
                    <p className="text-xs font-medium text-muted-foreground">
                      {formatDate(m.date)} {m.mentorName ? `· ${m.mentorName}` : ""}
                    </p>
                    <p className="mt-1 text-sm">{m.notes}</p>
                    {m.tasks.length > 0 && (
                      <ul className="mt-2 space-y-1">
                        {m.tasks.map((t) => (
                          <li
                            key={t.id}
                            className="flex items-center gap-2 text-xs text-muted-foreground"
                          >
                            <span className={t.done ? "text-success" : undefined}>
                              {t.done ? "✓" : "○"}
                            </span>
                            <span className={t.done ? "line-through" : undefined}>{t.title}</span>
                            {t.owner === "mentor" && <Badge tone="outline">mentor</Badge>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </section>

      <Card className="mt-8">
        <CardHeader>
          <CardTitle>Constância (últimos 91 dias)</CardTitle>
        </CardHeader>
        <CardContent>
          <Heatmap data={evolution.heatmap} />
        </CardContent>
      </Card>
    </>
  );
}
