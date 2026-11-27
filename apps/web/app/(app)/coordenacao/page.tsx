import { CalendarX, CircleAlert, UserPlus, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AreaEvolutionChart, MentorLoadChart, RiskDonut } from "@/components/charts/admin-charts";
import { buttonClasses } from "@/components/ui/button";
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
import { getAdminOverview } from "@/lib/services/admin";
import { requireContext } from "@/lib/session";

export const metadata: Metadata = { title: "Visão geral" };

export default async function AdminOverviewPage() {
  const ctx = await requireContext("admin");
  const overview = await getAdminOverview(ctx);

  return (
    <>
      <PageHeader
        title="Visão geral da operação"
        description="Saúde da carteira de alunos, carga dos mentores e evolução das notas."
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Alunos ativos" value={overview.activeStudents} icon={<Users />} />
        <StatCard
          label="Em risco"
          value={`${overview.highRiskPercent}%`}
          hint={`${overview.riskDistribution.high} alunos`}
          icon={<CircleAlert />}
          tone={overview.highRiskPercent > 20 ? "danger" : "warning"}
        />
        <StatCard
          label="Sem mentor"
          value={overview.unassignedStudents}
          hint={overview.unassignedStudents ? "aguardando distribuição" : "todos atribuídos"}
          icon={<UserPlus />}
          tone={overview.unassignedStudents ? "warning" : "success"}
        />
        <StatCard
          label="Sem encontro +14d"
          value={overview.withoutMeeting14.length}
          hint="precisam de agenda"
          icon={<CalendarX />}
          tone={overview.withoutMeeting14.length ? "warning" : "success"}
        />
      </div>

      {overview.unassignedStudents > 0 && (
        <Card className="mb-6 flex flex-col gap-3 border-warning/50 bg-warning-soft/40 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm">
            <strong>{overview.unassignedStudents} aluno(s) novo(s)</strong> ainda sem mentor.
          </p>
          <Link href="/coordenacao/distribuicao" className={buttonClasses("outline", "sm")}>
            Distribuir agora
          </Link>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <Card>
          <CardHeader>
            <CardTitle>Distribuição de risco</CardTitle>
            <CardDescription>Todos os alunos ativos</CardDescription>
          </CardHeader>
          <CardContent>
            <RiskDonut distribution={overview.riskDistribution} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Carga por mentor</CardTitle>
            <CardDescription>Alunos na carteira e quantos estão em risco</CardDescription>
          </CardHeader>
          <CardContent>
            <MentorLoadChart mentors={overview.mentors} />
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Evolução média por área</CardTitle>
            <CardDescription>Média mensal dos simulados de todos os alunos</CardDescription>
          </CardHeader>
          <CardContent>
            <AreaEvolutionChart data={overview.areaEvolution} />
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Alunos sem encontro há mais de 14 dias</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            {overview.withoutMeeting14.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Todos os alunos tiveram encontro nas últimas duas semanas.
              </p>
            ) : (
              <table className="w-full min-w-[480px] text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground uppercase">
                    <th className="py-2 font-medium">Aluno</th>
                    <th className="py-2 font-medium">Mentor</th>
                    <th className="py-2 text-right font-medium">Último encontro</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.withoutMeeting14.map((row) => (
                    <tr key={row.studentId} className="border-b last:border-0">
                      <td className="py-2.5">
                        <Link
                          href={`/mentor/alunos/${row.studentId}`}
                          className="font-medium hover:text-primary hover:underline"
                        >
                          {row.name}
                        </Link>
                      </td>
                      <td className="py-2.5 text-muted-foreground">
                        {row.mentorName ?? <Badge tone="warning">sem mentor</Badge>}
                      </td>
                      <td className="py-2.5 text-right tabular-nums">
                        {row.daysSince === null ? "nunca" : `há ${row.daysSince} dias`}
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
