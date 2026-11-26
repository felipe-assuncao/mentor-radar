import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

const REMINDER_ID = "daily-checkin-reminder";

/** Converte "HH:MM" em hora e minuto (padrão 20:00 se vier inválido). */
export function parseReminderTime(value: string): { hour: number; minute: number } {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return { hour: 20, minute: 0 };
  return { hour: Number(match[1]), minute: Number(match[2]) };
}

/**
 * Agenda (ou reagenda) a notificação diária lembrando do check-in, no horário escolhido no onboarding.
 * É local (agendada no aparelho): funciona offline e sem servidor de push.
 */
export async function scheduleDailyReminder(reminderTime: string): Promise<boolean> {
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== "granted") return false;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("lembretes", {
      name: "Lembretes de check-in",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  await Notifications.cancelScheduledNotificationAsync(REMINDER_ID).catch(() => undefined);
  const { hour, minute } = parseReminderTime(reminderTime);
  await Notifications.scheduleNotificationAsync({
    identifier: REMINDER_ID,
    content: {
      title: "Como foi o estudo hoje?",
      body: "Seu check-in leva 30 segundos e mantém sua sequência.",
      data: { url: "mentorradar://" },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      channelId: Platform.OS === "android" ? "lembretes" : undefined,
    },
  });
  return true;
}
