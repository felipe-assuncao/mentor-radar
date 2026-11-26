import type { Metadata } from "next";
import Link from "next/link";
import { ReassignControl } from "@/components/admin/reassign-row";
import { RiskBadge } from "@/components/risk";
import { Badge, Card, PageHeader } from "@/components/ui/primitives";
import { getAdminOverview, listAllStudentsForAssignment } from "@/lib/services/admin";
import { requireContext } from "@/lib/session";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Distribuição" };

export default async function DistributionPage() {
  const ctx = await requireContext("admin");
  const [students, overview] = await Promise.all([
    listAllStudentsForAssignment(ctx),
    getAdminOverview(ctx),
  ]);
  const mentors = overview.mentors.map((m) => ({ id: m.mentorId, name: m.name, load: m.students }));

  return (
    <>
      <PageHeader
        title="Distribuição de alunos"
        description="Atribua alunos novos e equilibre a carga entre mentores. O número entre parênteses é o tamanho atual da carteira."
      />
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[620px] text-sm">
          <thead>
            <tr className="border-b bg-muted/50 text-left text-xs tracking-wide text-muted-foreground uppercase">
              <th className="px-5 py-3 font-medium">Aluno</th>
              <th className="px-3 py-3 font-medium">Risco</th>
              <th className="px-5 py-3 font-medium">Mover para</th>
            </tr>
          </thead>
          <tbody>
            {students.map((s) => (
              <tr
                key={s.studentId}
                className={
                  s.mentorId
                    ? "border-b last:border-0"
                    : "border-b bg-warning-soft/30 last:border-0"
                }
                data-testid="assignment-row"
              >
                <td className="px-5 py-3">
                  <Link
                    href={`/mentor/alunos/${s.studentId}`}
                    className="font-medium hover:text-primary hover:underline"
                  >
                    {s.name}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {s.targetCourse ?? "Onboarding pendente"} · desde {formatDate(s.enrolledAt)}
                  </p>
                  {!s.mentorId && (
                    <Badge tone="warning" className="mt-1">
                      sem mentor
                    </Badge>
                  )}
                </td>
                <td className="px-3 py-3">
                  <RiskBadge risk={s.risk} showScore={false} />
                </td>
                <td className="px-5 py-3">
                  <ReassignControl
                    studentId={s.studentId}
                    studentName={s.name}
                    currentMentorId={s.mentorId}
                    mentors={mentors}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
