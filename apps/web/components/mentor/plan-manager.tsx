"use client";

import { addDays, formatMinutes } from "@mentor-radar/core";
import { SUBJECT_LABELS, type WeeklyPlanDTO } from "@mentor-radar/shared";
import { Check, ClipboardList, Sparkles, Trash2, WandSparkles } from "lucide-react";
import { useState, useTransition } from "react";
import { approvePlanAction, generatePlanAction, removePlanItemAction } from "@/app/actions/mentor";
import { PlanChecklist } from "@/components/student/plan-checklist";
import { Button } from "@/components/ui/button";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  FormMessage,
  Progress,
} from "@/components/ui/primitives";
import { formatDate, formatWeekday } from "@/lib/utils";

const SOURCE: Record<WeeklyPlanDTO["generatedBy"], string> = {
  ai: "Gerado pela IA",
  demo: "Gerado por regras (modo demo)",
  mentor: "Ajustado pelo mentor",
};

export function PlanManager({
  studentId,
  current,
  next,
  today,
  nextWeekStart,
}: {
  studentId: string;
  current: WeeklyPlanDTO | null;
  next: WeeklyPlanDTO | null;
  today: string;
  nextWeekStart: string;
}) {
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "error" | "success"; text: string } | null>(
    null,
  );

  const run = (
    key: string,
    fn: () => Promise<{ ok: boolean; error?: string; message?: string }>,
  ) => {
    setBusy(key);
    setFeedback(null);
    startTransition(async () => {
      const result = await fn();
      setBusy(null);
      if (!result.ok) setFeedback({ tone: "error", text: result.error ?? "Erro" });
      else if (result.message) setFeedback({ tone: "success", text: result.message });
    });
  };

  const dueCount = current?.items.filter((i) => i.date <= today).length ?? 0;
  const dueDone = current?.items.filter((i) => i.date <= today && i.done).length ?? 0;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Semana atual</CardTitle>
          <CardDescription>
            {current
              ? `${formatDate(current.weekStart)} a ${formatDate(addDays(current.weekStart, 6))}`
              : "Sem plano aprovado"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {current ? (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Tarefas que já venceram</span>
                  <span className="font-medium tabular-nums">
                    {dueDone}/{dueCount}
                  </span>
                </div>
                <Progress
                  value={dueCount ? (dueDone / dueCount) * 100 : 0}
                  tone={dueCount && dueDone / dueCount < 0.5 ? "warning" : "success"}
                  label="Tarefas vencidas concluídas"
                />
              </div>
              <details className="group">
                <summary className="cursor-pointer text-sm font-medium text-primary">
                  Ver tarefas da semana
                </summary>
                <div className="mt-4">
                  <PlanChecklist items={current.items} today={today} showProgress={false} />
                </div>
              </details>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              O aluno não tem plano aprovado nesta semana.
            </p>
          )}
        </CardContent>
      </Card>

      <Card className={next?.status === "draft" ? "border-primary/40" : undefined}>
        <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="flex flex-wrap items-center gap-2">
              Próxima semana
              {next && (
                <Badge tone={next.status === "approved" ? "success" : "primary"}>
                  {next.status === "approved" ? "Aprovado" : "Rascunho"}
                </Badge>
              )}
            </CardTitle>
            <CardDescription>
              {formatDate(nextWeekStart)} a {formatDate(addDays(nextWeekStart, 6))}
            </CardDescription>
          </div>
          {next?.status !== "approved" && (
            <Button
              variant={next ? "outline" : "default"}
              size="sm"
              loading={pending && busy === "generate"}
              disabled={pending}
              onClick={() => run("generate", () => generatePlanAction(studentId))}
              data-testid="generate-plan"
            >
              <WandSparkles aria-hidden /> {next ? "Gerar de novo" : "Gerar com IA"}
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {feedback && <FormMessage tone={feedback.tone}>{feedback.text}</FormMessage>}
          {!next ? (
            <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed px-4 py-8 text-center">
              <ClipboardList className="size-6 text-muted-foreground" aria-hidden />
              <p className="text-sm text-muted-foreground">
                A IA monta um rascunho a partir dos pontos fracos e da última nota. Você revisa e
                aprova antes de o aluno ver.
              </p>
            </div>
          ) : (
            <>
              {next.rationale && (
                <p className="flex gap-2 rounded-lg bg-accent/50 p-3 text-sm">
                  <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                  {next.rationale}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                {SOURCE[next.generatedBy]} · {next.items.length} tarefas ·{" "}
                {formatMinutes(next.items.reduce((s, i) => s + i.minutes, 0))}
              </p>
              <ul className="max-h-96 space-y-1.5 overflow-y-auto pr-1" data-testid="draft-items">
                {next.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center gap-3 rounded-lg border px-3 py-2 text-sm"
                  >
                    <span className="w-14 shrink-0 text-xs text-muted-foreground capitalize">
                      {formatWeekday(item.date)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{item.title}</span>
                      <span className="text-xs text-muted-foreground">
                        {SUBJECT_LABELS[item.subject]} · {formatMinutes(item.minutes)}
                      </span>
                    </span>
                    {next.status === "draft" && (
                      <button
                        type="button"
                        className="rounded-md p-1.5 text-muted-foreground hover:bg-danger-soft hover:text-danger disabled:opacity-50"
                        aria-label={`Remover tarefa ${item.title}`}
                        disabled={pending}
                        onClick={() =>
                          run(`rm-${item.id}`, () =>
                            removePlanItemAction(studentId, next.id, item.id),
                          )
                        }
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              {next.status === "draft" && (
                <Button
                  className="w-full"
                  loading={pending && busy === "approve"}
                  disabled={pending}
                  onClick={() => run("approve", () => approvePlanAction(studentId, next.id))}
                  data-testid="approve-plan"
                >
                  <Check aria-hidden /> Aprovar e liberar para o aluno
                </Button>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
