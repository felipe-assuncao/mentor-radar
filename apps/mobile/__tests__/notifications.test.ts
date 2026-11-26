jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  SchedulableTriggerInputTypes: { DAILY: "daily" },
  AndroidImportance: { DEFAULT: 3 },
}));

import { parseReminderTime } from "../lib/notifications";
import { localToday, shortWeekday } from "../lib/dates";

describe("lembrete diário", () => {
  it("interpreta o horário HH:MM do onboarding", () => {
    expect(parseReminderTime("07:30")).toEqual({ hour: 7, minute: 30 });
    expect(parseReminderTime("21:05")).toEqual({ hour: 21, minute: 5 });
  });

  it("usa 20:00 se o horário vier inválido", () => {
    expect(parseReminderTime("25:00")).toEqual({ hour: 20, minute: 0 });
    expect(parseReminderTime("")).toEqual({ hour: 20, minute: 0 });
  });
});

describe("datas", () => {
  it("formata a data local e o dia da semana", () => {
    expect(localToday(new Date(2026, 10, 26, 23, 59))).toBe("2026-11-26");
    expect(shortWeekday("2026-11-26")).toBe("qui, 26");
  });
});
