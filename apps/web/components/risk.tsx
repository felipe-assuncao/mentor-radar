import { RISK_LEVEL_LABELS, type RiskLevel, type RiskResult } from "@mentor-radar/shared";
import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge, type BadgeTone } from "./ui/primitives";

const TONE: Record<RiskLevel, BadgeTone> = { low: "success", medium: "warning", high: "danger" };
const BAR: Record<RiskLevel, string> = {
  low: "bg-success",
  medium: "bg-warning",
  high: "bg-danger",
};

export function RiskIcon({ level, className }: { level: RiskLevel; className?: string }) {
  const Icon = level === "high" ? CircleAlert : level === "medium" ? TriangleAlert : CircleCheck;
  return <Icon className={className} aria-hidden />;
}

export function RiskBadge({
  risk,
  showScore = true,
}: {
  risk: Pick<RiskResult, "level" | "score">;
  showScore?: boolean;
}) {
  return (
    <Badge
      tone={TONE[risk.level]}
      aria-label={`Risco ${RISK_LEVEL_LABELS[risk.level]}, score ${risk.score} de 100`}
    >
      <RiskIcon level={risk.level} className="size-3.5" />
      {RISK_LEVEL_LABELS[risk.level]}
      {showScore && <span className="tabular-nums opacity-80">· {risk.score}</span>}
    </Badge>
  );
}

export function RiskMeter({
  risk,
  className,
}: {
  risk: Pick<RiskResult, "level" | "score">;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div
          className={cn("h-full rounded-full", BAR[risk.level])}
          style={{ width: `${Math.max(4, risk.score)}%` }}
        />
      </div>
      <span className="w-6 text-xs tabular-nums text-muted-foreground">{risk.score}</span>
    </div>
  );
}

export function RiskReasons({ risk, limit }: { risk: RiskResult; limit?: number }) {
  const reasons = limit ? risk.reasons.slice(0, limit) : risk.reasons;
  if (!reasons.length) {
    return (
      <p className="text-sm text-muted-foreground">
        Nenhum sinal de risco: constância, humor e notas dentro do esperado.
      </p>
    );
  }
  return (
    <ul className="space-y-2">
      {reasons.map((r) => (
        <li key={r.factor} className="flex items-start justify-between gap-3 text-sm">
          <span className="flex items-start gap-2">
            <span
              className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", BAR[risk.level])}
              aria-hidden
            />
            {r.message}
          </span>
          <span
            className="shrink-0 text-xs tabular-nums text-muted-foreground"
            title="Pontos somados ao score"
          >
            +{Math.round(r.points)}
          </span>
        </li>
      ))}
    </ul>
  );
}
