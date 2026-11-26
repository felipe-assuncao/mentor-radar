import { CircleAlert, ClipboardList, TriangleAlert, Users } from "lucide-react";
import type { Metadata } from "next";
import { RadarView } from "@/components/mentor/radar-view";
import { EmptyState, PageHeader, StatCard } from "@/components/ui/primitives";
import { getRadar } from "@/lib/services/radar";
import { requireContext } from "@/lib/session";

export const metadata: Metadata = { title: "Radar de alunos" };

export default async function MentorRadarPage() {
  const ctx = await requireContext("mentor");
  const rows = await getRadar(ctx);
  const high = rows.filter((r) => r.risk.level === "high").length;
  const medium = rows.filter((r) => r.risk.level === "medium").length;
  const pending = rows.filter((r) => r.pendingPlan).length;

  return (
    <>
      <PageHeader
        eyebrow={`Olá, ${ctx.actor.name.replace(/^Dra?\.\s/, "").split(" ")[0]}`}
        title="Radar de alunos"
        description="Ordenado do maior para o menor risco de desistência. O score é recalculado a cada visita, a partir dos dados."
      />
      {rows.length === 0 ? (
        <EmptyState
          icon={<Users />}
          title="Sua carteira está vazia"
          description="Assim que a coordenação atribuir alunos a você, eles aparecem aqui."
        />
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <StatCard label="Alunos" value={rows.length} icon={<Users />} />
            <StatCard
              label="Em risco"
              value={high}
              hint="precisam de contato esta semana"
              icon={<CircleAlert />}
              tone={high ? "danger" : "success"}
            />
            <StatCard
              label="Atenção"
              value={medium}
              hint="sinais iniciais"
              icon={<TriangleAlert />}
              tone={medium ? "warning" : "success"}
            />
            <StatCard
              label="Planos pendentes"
              value={pending}
              hint="aguardando sua aprovação"
              icon={<ClipboardList />}
            />
          </div>
          <RadarView rows={rows} today={ctx.today} showMentorHint />
        </>
      )}
    </>
  );
}
