import { formatMinutes } from "@mentor-radar/core";
import { cn, formatDate } from "@/lib/utils";

const LEVELS = [
  "bg-muted",
  "bg-primary/25",
  "bg-primary/45",
  "bg-primary/70",
  "bg-primary",
] as const;

function level(minutes: number): number {
  if (minutes <= 0) return 0;
  if (minutes < 90) return 1;
  if (minutes < 180) return 2;
  if (minutes < 300) return 3;
  return 4;
}

/** Heatmap de constância estilo GitHub: uma coluna por semana, uma célula por dia. */
export function Heatmap({ data }: { data: { date: string; minutes: number }[] }) {
  if (!data.length) return null;
  const first = new Date(`${data[0]!.date}T12:00:00Z`).getUTCDay(); // 0 = domingo
  const offset = (first + 6) % 7; // semana começando na segunda
  const cells: ({ date: string; minutes: number } | null)[] = [
    ...Array<null>(offset).fill(null),
    ...data,
  ];
  const weeks = Math.ceil(cells.length / 7);
  const activeDays = data.filter((d) => d.minutes > 0).length;

  return (
    <figure className="space-y-3">
      <div className="overflow-x-auto pb-1">
        <div
          className="grid w-max grid-flow-col gap-[3px]"
          style={{
            gridTemplateRows: "repeat(7, minmax(0, 1fr))",
            gridTemplateColumns: `repeat(${weeks}, minmax(0, 1fr))`,
          }}
          role="img"
          aria-label={`Constância: ${activeDays} dias com estudo nos últimos ${data.length} dias`}
        >
          {cells.map((cell, i) =>
            cell ? (
              <div
                key={cell.date}
                className={cn("size-3.5 rounded-[3px] sm:size-4", LEVELS[level(cell.minutes)])}
                title={`${formatDate(cell.date)}: ${cell.minutes ? formatMinutes(cell.minutes) : "sem check-in"}`}
              />
            ) : (
              <div key={`empty-${i}`} className="size-3.5 sm:size-4" aria-hidden />
            ),
          )}
        </div>
      </div>
      <figcaption className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          {activeDays} de {data.length} dias com estudo
        </span>
        <span className="flex items-center gap-1" aria-hidden>
          menos
          {LEVELS.map((cls) => (
            <span key={cls} className={cn("size-3 rounded-[3px]", cls)} />
          ))}
          mais
        </span>
      </figcaption>
    </figure>
  );
}
