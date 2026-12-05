"use client";

import { AREAS, AREA_LABELS, type Area } from "@mentor-radar/shared";
import { useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cn, formatDate } from "@/lib/utils";

const COLORS: Record<Area | "average", string> = {
  average: "var(--chart-avg)",
  linguagens: "var(--chart-2)",
  humanas: "var(--chart-3)",
  natureza: "var(--chart-1)",
  matematica: "var(--chart-4)",
  redacao: "var(--chart-5)",
};

type Point = { date: string; name: string; average: number } & Record<Area, number>;

export function ScoresChart({
  data,
  target,
  height = 280,
}: {
  data: Point[];
  target: number | null;
  height?: number;
}) {
  const [visible, setVisible] = useState<Set<Area | "average">>(
    new Set(["average", "natureza", "matematica"]),
  );

  if (data.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        Registre o primeiro simulado para ver a evolução.
      </p>
    );
  }

  const toggle = (key: Area | "average") =>
    setVisible((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next.size ? next : current;
    });

  const series: (Area | "average")[] = ["average", ...AREAS];
  const values = data.flatMap((d) => series.filter((s) => visible.has(s)).map((s) => d[s]));
  const min = Math.max(0, Math.floor((Math.min(...values, target ?? 1000) - 40) / 50) * 50);
  const max = Math.min(1000, Math.ceil((Math.max(...values, target ?? 0) + 40) / 50) * 50);

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Séries do gráfico">
        {series.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => toggle(key)}
            aria-pressed={visible.has(key)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
              visible.has(key)
                ? "bg-card text-foreground"
                : "border-transparent bg-muted text-muted-foreground",
            )}
          >
            <span
              className={cn("size-2 rounded-full", !visible.has(key) && "opacity-30")}
              style={{ background: COLORS[key] }}
              aria-hidden
            />
            {key === "average" ? "Média" : AREA_LABELS[key]}
          </button>
        ))}
      </div>
      <div
        style={{ height }}
        role="img"
        aria-label="Gráfico de notas dos simulados ao longo do tempo"
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={formatDate}
              tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              domain={[min, max]}
              tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              contentStyle={{
                background: "var(--popover)",
                border: "1px solid var(--border)",
                borderRadius: 10,
                fontSize: 12,
              }}
              labelFormatter={(label, payload) =>
                `${payload?.[0]?.payload?.name ?? ""} · ${formatDate(String(label))}`
              }
              formatter={(value, name) => [
                value,
                name === "average" ? "Média" : AREA_LABELS[name as Area],
              ]}
            />
            {target && (
              <ReferenceLine
                y={target}
                stroke="var(--primary)"
                strokeDasharray="6 4"
                label={{
                  value: `Meta ${target}`,
                  position: "insideTopRight",
                  fontSize: 11,
                  fill: "var(--primary)",
                }}
              />
            )}
            {series
              .filter((key) => visible.has(key))
              .map((key) => (
                <Line
                  key={key}
                  type="monotone"
                  dataKey={key}
                  stroke={COLORS[key]}
                  strokeWidth={key === "average" ? 3 : 2}
                  dot={{ r: key === "average" ? 3 : 2 }}
                  activeDot={{ r: 5 }}
                  isAnimationActive={false}
                />
              ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
