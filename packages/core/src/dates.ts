/**
 * Datas do domínio são strings AAAA-MM-DD (dia "de calendário", sem hora).
 * Todas as contas são feitas em UTC para nunca depender do fuso do servidor.
 */

const DAY_MS = 86_400_000;

/** Fuso padrão da operação (Natal/RN, UTC-3, sem horário de verão). */
export const DEFAULT_TIME_ZONE = "America/Fortaleza";

export function parseISODate(value: string): number {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) throw new Error(`Data inválida: ${value}`);
  return Date.UTC(year, month - 1, day);
}

export function formatISODate(epochMs: number): string {
  return new Date(epochMs).toISOString().slice(0, 10);
}

/** Dias de `from` até `to` (positivo se `to` for depois). */
export function daysBetween(from: string, to: string): number {
  return Math.round((parseISODate(to) - parseISODate(from)) / DAY_MS);
}

export function addDays(date: string, amount: number): string {
  return formatISODate(parseISODate(date) + amount * DAY_MS);
}

/** Segunda-feira da semana que contém `date`. */
export function startOfWeek(date: string): string {
  const weekday = new Date(parseISODate(date)).getUTCDay(); // 0 = domingo
  const offset = weekday === 0 ? -6 : 1 - weekday;
  return addDays(date, offset);
}

/** "Hoje" no fuso informado, como AAAA-MM-DD. */
export function todayISO(timeZone: string = DEFAULT_TIME_ZONE, now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function maxDate(dates: readonly string[]): string | null {
  if (dates.length === 0) return null;
  return dates.reduce((latest, current) => (current > latest ? current : latest));
}

export function clamp(value: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, value));
}
