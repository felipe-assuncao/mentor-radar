import { AREAS, type Area } from "@mentor-radar/shared";
import { addDays, daysBetween } from "./dates";
import { mean } from "./stats";

/**
 * Dias seguidos com check-in. Se o aluno ainda não fez o check-in de hoje,
 * a sequência que terminou ontem continua valendo (ele ainda tem o dia para registrar).
 */
export function computeStreak(dates: readonly string[], today: string): number {
  const set = new Set(dates);
  let cursor = set.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** Um ponto por dia (do mais antigo para hoje), com os minutos estudados. */
export function buildHeatmap(
  checkins: readonly { date: string; minutes: number }[],
  today: string,
  days = 91,
): { date: string; minutes: number }[] {
  const byDate = new Map<string, number>();
  for (const c of checkins) byDate.set(c.date, (byDate.get(c.date) ?? 0) + c.minutes);
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(today, i - (days - 1));
    return { date, minutes: byDate.get(date) ?? 0 };
  });
}

export function averageScore(scores: Record<Area, number>): number {
  return Math.round(AREAS.reduce((sum, area) => sum + scores[area], 0) / AREAS.length);
}

export interface WindowCheckin {
  date: string;
  minutes: number;
  questionsDone: number;
  questionsCorrect: number;
  mood: number;
}

export function windowStats(checkins: readonly WindowCheckin[], today: string, days = 7) {
  const from = addDays(today, -(days - 1));
  const inWindow = checkins.filter((c) => c.date >= from && c.date <= today);
  const questions = inWindow.reduce((sum, c) => sum + c.questionsDone, 0);
  const correct = inWindow.reduce((sum, c) => sum + c.questionsCorrect, 0);
  const moodAvg = mean(inWindow.map((c) => c.mood));
  return {
    days: inWindow.length,
    minutes: inWindow.reduce((sum, c) => sum + c.minutes, 0),
    questions,
    accuracy: questions > 0 ? correct / questions : null,
    mood: moodAvg === null ? null : Math.round(moodAvg * 10) / 10,
  };
}

/**
 * Fração das tarefas do plano que já deveriam ter sido feitas (data <= hoje) e foram.
 * Retorna `null` quando ainda não venceu nenhuma tarefa.
 */
export function planCompletionToDate(
  items: readonly { date: string; done: boolean }[],
  today: string,
): number | null {
  const due = items.filter((item) => item.date <= today);
  if (due.length === 0) return null;
  return due.filter((item) => item.done).length / due.length;
}

export function planCompletion(items: readonly { done: boolean }[]): number {
  if (items.length === 0) return 0;
  return items.filter((item) => item.done).length / items.length;
}

/** Dias desde uma data, ou `null` se nunca aconteceu. */
export function daysSince(date: string | null, today: string): number | null {
  return date === null ? null : daysBetween(date, today);
}
