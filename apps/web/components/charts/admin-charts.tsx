"use client";

import {
  AREAS,
  AREA_LABELS,
  RISK_LEVEL_LABELS,
  type Area,
  type MentorLoadRow,
  type RiskLevel,
} from "@mentor-radar/shared";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const tooltipStyle = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 10,
  fontSize: 12,
};
const tick = { fontSize: 12, fill: "var(--muted-foreground)" };
const RISK_COLORS: Record<RiskLevel, string> = {
  low: "var(--success)",
  medium: "var(--warning)",
  high: "var(--danger)",
};

export function RiskDonut({ distribution }: { distribution: Record<RiskLevel, number> }) {
  const data = (Object.keys(distribution) as RiskLevel[]).map((level) => ({
    level,
    name: RISK_LEVEL_LABELS[level],
    value: distribution[level],
  }));
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <div className="flex flex-wrap items-center justify-center gap-6">
      <div
        className="relative size-40 shrink-0"
        role="img"
        aria-label="Distribuição de risco dos alunos"
      >
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={52}
              outerRadius={76}
              paddingAngle={2}
              stroke="none"
              isAnimationActive={false}
            >
              {data.map((d) => (
                <Cell key={d.level} fill={RISK_COLORS[d.level]} />
              ))}
            </Pie>
            <Tooltip contentStyle={tooltipStyle} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold tabular-nums">{total}</span>
          <span className="text-xs text-muted-foreground">alunos</span>
        </div>
      </div>
      <ul className="space-y-2 text-sm">
        {data.map((d) => (
          <li key={d.level} className="flex items-center gap-2">
            <span
              className="size-2.5 rounded-full"
              style={{ background: RISK_COLORS[d.level] }}
              aria-hidden
            />
            <span className="w-20">{d.name}</span>
            <span className="font-medium tabular-nums">{d.value}</span>
            <span className="text-muted-foreground tabular-nums">
              ({total ? Math.round((d.value / total) * 100) : 0}%)
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function MentorLoadChart({ mentors }: { mentors: MentorLoadRow[] }) {
  const data = mentors.map((m) => ({
    name: m.name.replace(/^Dra?\.\s/, "").split(" ")[0],
    "Em risco": m.highRisk,
    "Demais alunos": m.students - m.highRisk,
  }));
  return (
    <div className="h-64" role="img" aria-label="Carga de alunos por mentor">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="name" tick={tick} tickLine={false} axisLine={false} />
          <YAxis allowDecimals={false} tick={tick} tickLine={false} axisLine={false} />
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--muted)" }} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar
            dataKey="Demais alunos"
            stackId="a"
            fill="var(--chart-1)"
            radius={[0, 0, 0, 0]}
            isAnimationActive={false}
          />
          <Bar
            dataKey="Em risco"
            stackId="a"
            fill="var(--danger)"
            radius={[6, 6, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const AREA_COLORS: Record<Area, string> = {
  linguagens: "var(--chart-2)",
  humanas: "var(--chart-3)",
  natureza: "var(--chart-1)",
  matematica: "var(--chart-4)",
  redacao: "var(--chart-5)",
};

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export function AreaEvolutionChart({
  data,
}: {
  data: ({ month: string } & Record<Area, number>)[];
}) {
  const formatMonth = (m: string) => MONTHS[Number(m.slice(5, 7)) - 1] ?? m;
  return (
    <div className="h-64" role="img" aria-label="Nota média por área ao longo dos meses">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="month"
            tickFormatter={formatMonth}
            tick={tick}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            domain={["dataMin - 30", "dataMax + 30"]}
            tick={tick}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v: number) => String(Math.round(v))}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            labelFormatter={(l) => formatMonth(String(l))}
            formatter={(v, n) => [v, AREA_LABELS[n as Area]]}
          />
          <Legend
            formatter={(v: string) => AREA_LABELS[v as Area]}
            wrapperStyle={{ fontSize: 12 }}
          />
          {AREAS.map((area) => (
            <Line
              key={area}
              type="monotone"
              dataKey={area}
              stroke={AREA_COLORS[area]}
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
