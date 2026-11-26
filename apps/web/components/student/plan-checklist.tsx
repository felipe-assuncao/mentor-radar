"use client";

import { formatMinutes } from "@mentor-radar/core";
import { SUBJECT_LABELS, type PlanItemDTO } from "@mentor-radar/shared";
import { Check } from "lucide-react";
import { useOptimistic, useState, useTransition } from "react";
import { togglePlanItemAction } from "@/app/actions/student";
import { Badge, FormMessage, Progress } from "@/components/ui/primitives";
import { cn, formatWeekday } from "@/lib/utils";

interface Props {
  items: PlanItemDTO[];
  today: string;
  /** Aluno pode marcar; mentor só visualiza. */
  interactive?: boolean;
  /** Mostrar apenas um dia (ex.: tarefas de hoje no início). */
  onlyDate?: string;
  showProgress?: boolean;
}

export function PlanChecklist({
  items,
  today,
  interactive = false,
  onlyDate,
  showProgress = true,
}: Props) {
  const [optimistic, setOptimistic] = useOptimistic(
    items,
    (state, update: { id: string; done: boolean }) =>
      state.map((i) => (i.id === update.id ? { ...i, done: update.done } : i)),
  );
  const [, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const toggle = (item: PlanItemDTO) => {
    if (!interactive) return;
    setError(null);
    startTransition(async () => {
      setOptimistic({ id: item.id, done: !item.done });
      const result = await togglePlanItemAction(item.id, !item.done);
      if (!result.ok) setError(result.error);
    });
  };

  const visible = onlyDate ? optimistic.filter((i) => i.date === onlyDate) : optimistic;
  const days = [...new Set(visible.map((i) => i.date))];
  const done = optimistic.filter((i) => i.done).length;

  return (
    <div className="space-y-5">
      {showProgress && (
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Progresso da semana</span>
            <span className="font-medium tabular-nums">
              {done}/{optimistic.length} tarefas
            </span>
          </div>
          <Progress
            value={(done / Math.max(1, optimistic.length)) * 100}
            tone="success"
            label="Progresso do plano"
          />
        </div>
      )}
      {error && <FormMessage tone="error">{error}</FormMessage>}
      {days.map((date) => (
        <section key={date} aria-label={formatWeekday(date)}>
          {!onlyDate && (
            <h3 className="mb-2 flex items-center gap-2 text-sm font-medium capitalize">
              {formatWeekday(date)}
              {date === today && <Badge tone="primary">hoje</Badge>}
            </h3>
          )}
          <ul className="space-y-2">
            {visible
              .filter((i) => i.date === date)
              .map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => toggle(item)}
                    disabled={!interactive}
                    role="checkbox"
                    aria-checked={item.done}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg border bg-card p-3 text-left transition-colors",
                      interactive && "hover:bg-muted cursor-pointer",
                      !interactive && "cursor-default",
                      date < today && !item.done && "border-warning/50",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors",
                        item.done ? "border-success bg-success text-white" : "border-input",
                      )}
                      aria-hidden
                    >
                      {item.done && <Check className="size-3.5" strokeWidth={3} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block text-sm font-medium",
                          item.done && "text-muted-foreground line-through",
                        )}
                      >
                        {item.title}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {SUBJECT_LABELS[item.subject]} · {formatMinutes(item.minutes)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
