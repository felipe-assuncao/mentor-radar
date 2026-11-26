import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Avatar, Badge, Card, PageHeader, Progress } from "@/components/ui/primitives";
import { getAdminOverview } from "@/lib/services/admin";
import { requireContext } from "@/lib/session";

export const metadata: Metadata = { title: "Mentores" };

export default async function MentorsPage() {
  const ctx = await requireContext("admin");
  const { mentors } = await getAdminOverview(ctx);
  const maxStudents = Math.max(1, ...mentors.map((m) => m.students));

  return (
    <>
      <PageHeader
        title="Mentores"
        description="Carga de cada carteira, risco médio dos alunos e frequência de encontros nos últimos 30 dias."
      />
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b bg-muted/50 text-left text-xs tracking-wide text-muted-foreground uppercase">
              <th className="px-5 py-3 font-medium">Mentor</th>
              <th className="px-3 py-3 font-medium">Alunos</th>
              <th className="px-3 py-3 font-medium">Em risco</th>
              <th className="px-3 py-3 font-medium">Risco médio</th>
              <th className="px-3 py-3 font-medium">Encontros · 30d</th>
              <th className="px-5 py-3" />
            </tr>
          </thead>
          <tbody>
            {mentors.map((m) => {
              const perStudent = m.students ? m.meetingsLast30 / m.students : 0;
              return (
                <tr key={m.mentorId} className="border-b last:border-0 hover:bg-muted/40">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <Avatar name={m.name} />
                      <span className="font-medium">{m.name}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3.5">
                    <div className="flex items-center gap-3">
                      <span className="w-6 tabular-nums">{m.students}</span>
                      <Progress
                        value={(m.students / maxStudents) * 100}
                        className="w-24"
                        label={`Carga de ${m.name}`}
                      />
                    </div>
                  </td>
                  <td className="px-3 py-3.5">
                    <Badge tone={m.highRisk >= 3 ? "danger" : m.highRisk ? "warning" : "success"}>
                      {m.highRisk}
                    </Badge>
                  </td>
                  <td className="px-3 py-3.5 tabular-nums">{m.averageRisk}</td>
                  <td className="px-3 py-3.5 tabular-nums">
                    {m.meetingsLast30}{" "}
                    <span className="text-xs text-muted-foreground">
                      ({perStudent.toFixed(1).replace(".", ",")}/aluno)
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <Link
                      href={`/coordenacao/radar?mentor=${m.mentorId}`}
                      className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                    >
                      Ver carteira <ChevronRight className="size-4" aria-hidden />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </>
  );
}
