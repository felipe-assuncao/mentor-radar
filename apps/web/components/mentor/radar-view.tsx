"use client";

import { daysBetween } from "@mentor-radar/core";
import type { RadarRow, RiskLevel } from "@mentor-radar/shared";
import { ChevronRight, ClipboardList, Search, Users } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { RiskBadge, RiskMeter } from "@/components/risk";
import { Badge, Card, EmptyState, Input } from "@/components/ui/primitives";
import { cn, relativeDays } from "@/lib/utils";

type Filter = "all" | RiskLevel | "pending";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "Todos" },
  { key: "high", label: "Em risco" },
  { key: "medium", label: "Atenção" },
  { key: "low", label: "Estáveis" },
  { key: "pending", label: "Plano pendente" },
];

export function RadarView({
  rows,
  today,
  showMentorHint = false,
}: {
  rows: RadarRow[];
  today: string;
  showMentorHint?: boolean;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const counts = useMemo(
    () => ({
      all: rows.length,
      high: rows.filter((r) => r.risk.level === "high").length,
      medium: rows.filter((r) => r.risk.level === "medium").length,
      low: rows.filter((r) => r.risk.level === "low").length,
      pending: rows.filter((r) => r.pendingPlan).length,
    }),
    [rows],
  );

  const normalized = query.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const visible = rows.filter((r) => {
    if (filter === "pending" ? !r.pendingPlan : filter !== "all" && r.risk.level !== filter)
      return false;
    if (!normalized) return true;
    return r.name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().includes(normalized);
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="tablist"
          aria-label="Filtrar alunos"
        >
          {FILTERS.map((f) => (
            <button
              key={f.key}
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={cn(
                "inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
                filter === f.key
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:bg-muted",
              )}
            >
              {f.label}
              <span
                className={cn(
                  "rounded-full px-1.5 text-xs tabular-nums",
                  filter === f.key ? "bg-background/20" : "bg-muted",
                )}
              >
                {counts[f.key]}
              </span>
            </button>
          ))}
        </div>
        <div className="relative lg:w-64">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            placeholder="Buscar aluno"
            aria-label="Buscar aluno pelo nome"
            className="pl-9"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={<Users />}
          title="Nenhum aluno neste filtro"
          description="Tente outro filtro ou limpe a busca."
        />
      ) : (
        <Card className="divide-y overflow-hidden">
          <div className="hidden grid-cols-[minmax(0,2fr)_minmax(0,1.1fr)_minmax(0,2.6fr)_minmax(0,1fr)_minmax(0,1fr)_24px] gap-4 bg-muted/50 px-5 py-2.5 text-xs font-medium tracking-wide text-muted-foreground uppercase md:grid">
            <span>Aluno</span>
            <span>Risco</span>
            <span>Principal motivo</span>
            <span>Check-in</span>
            <span>Encontro</span>
            <span />
          </div>
          {visible.map((row) => {
            const lastCheckinDays = row.lastCheckin ? daysBetween(row.lastCheckin, today) : null;
            const lastMeetingDays = row.lastMeeting ? daysBetween(row.lastMeeting, today) : null;
            return (
              <Link
                key={row.studentId}
                href={`/mentor/alunos/${row.studentId}`}
                className="group grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-5 py-4 transition-colors hover:bg-muted/50 md:grid-cols-[minmax(0,2fr)_minmax(0,1.1fr)_minmax(0,2.6fr)_minmax(0,1fr)_minmax(0,1fr)_24px]"
                data-testid="radar-row"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{row.name}</p>
                  <p className="flex items-center gap-2 truncate text-xs text-muted-foreground">
                    {row.targetCourse ?? "Objetivo não definido"}
                    {row.latestAverage !== null && (
                      <span className="tabular-nums">· média {row.latestAverage}</span>
                    )}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1.5 md:items-start">
                  <RiskBadge risk={row.risk} showScore={false} />
                  <RiskMeter risk={row.risk} className="hidden md:flex" />
                </div>
                <div className="col-span-2 min-w-0 text-sm md:col-span-1">
                  <p className="line-clamp-2 text-muted-foreground md:text-foreground">
                    {row.risk.reasons[0]?.message ?? "Sem sinais de risco"}
                  </p>
                  {row.pendingPlan && (
                    <Badge tone="primary" className="mt-1.5">
                      <ClipboardList className="size-3" aria-hidden /> Plano aguardando aprovação
                    </Badge>
                  )}
                </div>
                <p
                  className={cn(
                    "hidden text-sm md:block",
                    lastCheckinDays !== null && lastCheckinDays >= 3 && "font-medium text-danger",
                  )}
                >
                  {relativeDays(lastCheckinDays)}
                </p>
                <p
                  className={cn(
                    "hidden text-sm md:block",
                    (lastMeetingDays === null || lastMeetingDays > 14) &&
                      "font-medium text-warning",
                  )}
                >
                  {relativeDays(lastMeetingDays)}
                </p>
                <ChevronRight
                  className="hidden size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 md:block"
                  aria-hidden
                />
              </Link>
            );
          })}
        </Card>
      )}
      {showMentorHint && (
        <p className="text-xs text-muted-foreground">
          Clique em um aluno para ver a ficha completa e preparar o encontro.
        </p>
      )}
    </div>
  );
}
