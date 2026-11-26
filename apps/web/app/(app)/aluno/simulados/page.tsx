import { AREAS, AREA_LABELS } from "@mentor-radar/shared";
import type { Metadata } from "next";
import { ScoresChart } from "@/components/charts/scores-chart";
import { ExamForm } from "@/components/student/exam-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
} from "@/components/ui/primitives";
import { listExams } from "@/lib/services/exams";
import { studentPage } from "@/lib/student-page";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Simulados" };

export default async function ExamsPage() {
  const { ctx, profile } = await studentPage();
  const exams = await listExams(ctx);
  const chartData = [...exams]
    .reverse()
    .map((e) => ({ date: e.date, name: e.name, average: e.average, ...e.scores }));

  return (
    <>
      <PageHeader
        title="Simulados"
        description="Registre suas notas por área para acompanhar a evolução até a nota de corte."
      />
      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Novo simulado</CardTitle>
            <CardDescription>Notas de 0 a 1000 em cada área.</CardDescription>
          </CardHeader>
          <CardContent>
            <ExamForm today={ctx.today} nextNumber={exams.length + 1} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Evolução</CardTitle>
          </CardHeader>
          <CardContent>
            <ScoresChart data={chartData} target={profile.targetScore} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Histórico</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            {exams.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum simulado registrado ainda.</p>
            ) : (
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground uppercase">
                    <th className="py-2 pr-3 font-medium">Simulado</th>
                    {AREAS.map((a) => (
                      <th key={a} className="px-2 py-2 text-right font-medium">
                        {AREA_LABELS[a]}
                      </th>
                    ))}
                    <th className="py-2 pl-2 text-right font-medium">Média</th>
                  </tr>
                </thead>
                <tbody>
                  {exams.map((e) => (
                    <tr key={e.id} className="border-b last:border-0">
                      <td className="py-2.5 pr-3">
                        <p className="font-medium">{e.name}</p>
                        <p className="text-xs text-muted-foreground">{formatDate(e.date)}</p>
                      </td>
                      {AREAS.map((a) => (
                        <td key={a} className="px-2 py-2.5 text-right tabular-nums">
                          {e.scores[a]}
                        </td>
                      ))}
                      <td className="py-2.5 pl-2 text-right font-semibold tabular-nums">
                        {e.average}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
