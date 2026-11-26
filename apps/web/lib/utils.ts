import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  timeZone: "UTC",
});
const weekdayFormatter = new Intl.DateTimeFormat("pt-BR", {
  weekday: "short",
  day: "2-digit",
  timeZone: "UTC",
});
const longFormatter = new Intl.DateTimeFormat("pt-BR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

/** "26 de nov." a partir de AAAA-MM-DD. */
export function formatDate(iso: string): string {
  return dateFormatter.format(new Date(`${iso}T12:00:00Z`)).replace(".", "");
}

export function formatWeekday(iso: string): string {
  return weekdayFormatter.format(new Date(`${iso}T12:00:00Z`)).replace(".", "");
}

export function formatLongDate(iso: string): string {
  const text = longFormatter.format(new Date(`${iso}T12:00:00Z`));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function relativeDays(days: number | null): string {
  if (days === null) return "nunca";
  if (days <= 0) return "hoje";
  if (days === 1) return "ontem";
  return `há ${days} dias`;
}

export function initials(name: string): string {
  return name
    .replace(/^Dra?\.\s/, "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}
