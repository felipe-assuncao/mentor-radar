import type { Metadata } from "next";
import Link from "next/link";
import { RadarView } from "@/components/mentor/radar-view";
import { PageHeader } from "@/components/ui/primitives";
import { listMentors } from "@/lib/services/admin";
import { getRadar } from "@/lib/services/radar";
import { requireContext } from "@/lib/session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Radar geral" };

export default async function AdminRadarPage({ searchParams }: PageProps<"/coordenacao/radar">) {
  const ctx = await requireContext("admin");
  const { mentor } = await searchParams;
  const mentorId = typeof mentor === "string" ? mentor : undefined;
  const [rows, mentors] = await Promise.all([getRadar(ctx, mentorId), listMentors(ctx)]);

  return (
    <>
      <PageHeader
        title="Radar geral"
        description="Todos os alunos da operação, do maior para o menor risco."
      />
      <nav
        aria-label="Filtrar por mentor"
        className="-mx-1 mb-4 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {[{ id: undefined, name: "Todos os mentores" }, ...mentors].map((m) => (
          <Link
            key={m.id ?? "all"}
            href={m.id ? `/coordenacao/radar?mentor=${m.id}` : "/coordenacao/radar"}
            aria-current={mentorId === m.id ? "page" : undefined}
            className={cn(
              "rounded-full border px-3 py-1 text-sm whitespace-nowrap transition-colors",
              mentorId === m.id
                ? "border-primary bg-accent font-medium text-accent-foreground"
                : "hover:bg-muted",
            )}
          >
            {m.name}
          </Link>
        ))}
      </nav>
      <RadarView rows={rows} today={ctx.today} />
    </>
  );
}
