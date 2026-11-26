import { AREAS, AREA_LABELS } from "@mentor-radar/shared";
import { addDays, clamp, daysBetween, maxDate } from "../dates";
import { formatDecimal, formatMinutes, formatPercent, pluralize } from "../format";
import { linearRegressionSlope } from "../stats";
import { FACTOR_PARAMS } from "./config";
import type { FactorSignal, RiskInput } from "./types";

/** Converte uma faixa linear [start → end] em 0..1 (funciona com faixas crescentes ou decrescentes). */
function ramp(value: number, start: number, end: number): number {
  if (start === end) return value >= end ? 1 : 0;
  return clamp((value - start) / (end - start));
}

function signal(ratio: number, message: string): FactorSignal | null {
  return ratio > 0 ? { ratio, message } : null;
}

export function inactivityFactor(input: RiskInput): FactorSignal | null {
  const p = FACTOR_PARAMS.inactivity;
  const last = maxDate(input.checkins.map((c) => c.date));

  if (last === null) {
    const sinceEnroll = daysBetween(input.enrolledAt, input.today);
    if (sinceEnroll <= p.graceDays) return null;
    return signal(
      ramp(sinceEnroll, p.startAfterDays, p.maxAtDays),
      `Nenhum check-in desde a entrada na plataforma (${pluralize(sinceEnroll, "dia", "dias")})`,
    );
  }

  const days = daysBetween(last, input.today);
  return signal(
    ramp(days, p.startAfterDays, p.maxAtDays),
    `Sem check-in há ${pluralize(days, "dia", "dias")}`,
  );
}

function averageMinutes(input: RiskInput, days: number): number {
  const from = addDays(input.today, -(days - 1));
  const total = input.checkins
    .filter((c) => c.date >= from && c.date <= input.today)
    .reduce((sum, c) => sum + c.minutes, 0);
  return total / days;
}

export function studyDropFactor(input: RiskInput): FactorSignal | null {
  const p = FACTOR_PARAMS.studyDrop;
  const firstDate = input.checkins.reduce<string | null>(
    (first, c) => (first === null || c.date < first ? c.date : first),
    null,
  );
  // Sem pelo menos duas semanas de histórico não dá para falar em "queda".
  if (firstDate === null || daysBetween(firstDate, input.today) < 14) return null;

  const avg28 = averageMinutes(input, 28);
  if (avg28 < p.minBaselineMinutes) return null;
  const avg7 = averageMinutes(input, 7);
  const drop = 1 - avg7 / avg28;

  return signal(
    ramp(drop, p.startAtDrop, p.maxAtDrop),
    `Tempo de estudo caiu ${formatPercent(drop)} (${formatMinutes(avg7)}/dia na semana vs. ${formatMinutes(avg28)}/dia no mês)`,
  );
}

export function mockTrendFactor(input: RiskInput): FactorSignal | null {
  const p = FACTOR_PARAMS.mockTrend;
  const recent = [...input.mockExams].sort((a, b) => a.date.localeCompare(b.date)).slice(-p.window);
  if (recent.length < 2) return null;

  let worst: { area: (typeof AREAS)[number]; delta: number } | null = null;
  for (const area of AREAS) {
    const slope = linearRegressionSlope(recent.map((exam) => exam.scores[area]));
    const delta = slope * (recent.length - 1);
    if (worst === null || delta < worst.delta) worst = { area, delta };
  }
  if (worst === null || -worst.delta < p.minDrop) return null;

  const drop = Math.round(-worst.delta);
  const window =
    recent.length === 2 ? "nos 2 últimos simulados" : `nos últimos ${recent.length} simulados`;
  return signal(
    ramp(drop, 0, p.maxAtDrop),
    `${AREA_LABELS[worst.area]} caiu ${drop} pontos ${window}`,
  );
}

export function moodFactor(input: RiskInput): FactorSignal | null {
  const p = FACTOR_PARAMS.mood;
  const from = addDays(input.today, -(p.windowDays - 1));
  const recent = input.checkins.filter((c) => c.date >= from && c.date <= input.today);
  if (recent.length < p.minCheckins) return null;

  const average = recent.reduce((sum, c) => sum + c.mood, 0) / recent.length;
  return signal(
    ramp(average, p.okAt, p.maxAt),
    `Humor médio ${formatDecimal(average)} nos últimos ${p.windowDays} dias`,
  );
}

export function planCompletionFactor(input: RiskInput): FactorSignal | null {
  const p = FACTOR_PARAMS.planCompletion;
  if (input.planCompletion === null) return null;
  const completion = clamp(input.planCompletion);
  return signal(
    ramp(completion, p.okAt, p.maxAt),
    `Só ${formatPercent(completion)} das tarefas do plano da semana concluídas`,
  );
}

export function meetingGapFactor(input: RiskInput): FactorSignal | null {
  const p = FACTOR_PARAMS.meetingGap;
  if (input.lastMeetingDate === null) {
    const sinceEnroll = daysBetween(input.enrolledAt, input.today);
    return signal(
      ramp(sinceEnroll, p.okUntilDays, p.maxAtDays),
      `Ainda sem encontro com o mentor (${pluralize(sinceEnroll, "dia", "dias")} na plataforma)`,
    );
  }
  const days = daysBetween(input.lastMeetingDate, input.today);
  return signal(
    ramp(days, p.okUntilDays, p.maxAtDays),
    `Último encontro com o mentor há ${days} dias`,
  );
}
