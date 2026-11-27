import {
  AREAS,
  AREA_LABELS,
  type Area,
  type MockExamDTO,
  QUESTIONS_PER_AREA,
} from "@mentor-radar/shared";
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
        description="Registre os acertos ou a nota TRI de cada área para acompanhar a evolução até a nota de corte."
      />
      <div className="grid gap-6 [&>*]:min-w-0">
        <Card>
          <CardHeader>
            <CardTitle>Novo simulado</CardTitle>
            <CardDescription>
              Pelos acertos (com estimativa da nota TRI) ou pela nota TRI que o simulado informou.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ExamForm today={ctx.today} nextNumber={exams.length + 1} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Evolução</CardTitle>
            <CardDescription>
              Nota de cada área na escala do ENEM. Nos simulados registrados por acertos, é a
              estimativa TRI.
            </CardDescription>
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
                          <ScoreCell exam={e} area={a} />
                        </td>
                      ))}
                      <td className="py-2.5 pl-2 text-right font-semibold tabular-nums">
                        {e.mode === "hits" && "≈"}
                        {e.average}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {exams.some((e) => e.mode === "hits") && (
              <p className="mt-3 text-xs text-muted-foreground">
                ≈ nota TRI estimada a partir dos acertos (de {QUESTIONS_PER_AREA} questões por
                área).
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function ScoreCell({ exam, area }: { exam: MockExamDTO; area: Area }) {
  const hits = area === "redacao" ? undefined : exam.hits?.[area];
  if (hits === undefined) return <>{exam.scores[area]}</>;
  return (
    <>
      <span title="Nota TRI estimada a partir dos acertos">≈{exam.scores[area]}</span>
      <span className="block text-xs text-muted-foreground">
        {hits}/{QUESTIONS_PER_AREA}
      </span>
    </>
  );
}
