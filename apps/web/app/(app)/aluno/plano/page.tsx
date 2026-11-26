import { addDays, formatMinutes } from "@mentor-radar/core";
import { ClipboardList, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import { PlanChecklist } from "@/components/student/plan-checklist";
import { Badge, Card, CardContent, EmptyState, PageHeader } from "@/components/ui/primitives";
import { getPlan } from "@/lib/services/plans";
import { studentPage } from "@/lib/student-page";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Plano da semana" };

export default async function PlanPage() {
  const { ctx } = await studentPage();
  const plan = await getPlan(ctx);

  if (!plan) {
    return (
      <>
        <PageHeader title="Plano da semana" />
        <EmptyState
          icon={<ClipboardList />}
          title="Seu plano ainda não foi aprovado"
          description="O mentor revisa o plano gerado para você antes de liberar. Assim que ele aprovar, as tarefas aparecem aqui."
        />
      </>
    );
  }

  const totalMinutes = plan.items.reduce((s, i) => s + i.minutes, 0);
  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Plano da semana"
        description={`${formatDate(plan.weekStart)} a ${formatDate(addDays(plan.weekStart, 6))} · ${plan.items.length} tarefas · ${formatMinutes(totalMinutes)} no total`}
        actions={<Badge tone="success">Aprovado pelo mentor</Badge>}
      />
      {plan.rationale && (
        <Card className="mb-6 border-primary/30 bg-accent/40">
          <CardContent className="flex gap-3 p-4">
            <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <p className="text-sm">{plan.rationale}</p>
          </CardContent>
        </Card>
      )}
      <PlanChecklist items={plan.items} today={ctx.today} interactive />
    </div>
  );
}
