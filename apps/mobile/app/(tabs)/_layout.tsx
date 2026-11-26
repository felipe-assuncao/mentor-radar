import { useQuery } from "@tanstack/react-query";
import { Redirect, Tabs } from "expo-router";
import { CalendarCheck, ClipboardList, NotebookPen, TrendingUp } from "lucide-react-native";
import { useEffect } from "react";
import { Text, useColorScheme, View } from "react-native";
import { Button, Loading, Screen } from "@/components/ui";
import { api } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { scheduleDailyReminder } from "@/lib/notifications";

export default function TabsLayout() {
  const dark = useColorScheme() === "dark";
  const { data: session, isPending } = authClient.useSession();
  const me = useQuery({ queryKey: ["me"], queryFn: api.me, enabled: Boolean(session) });

  // Agenda o lembrete diário no horário escolhido pelo aluno no onboarding.
  const reminderTime = me.data?.student?.reminderTime;
  useEffect(() => {
    if (reminderTime) void scheduleDailyReminder(reminderTime);
  }, [reminderTime]);

  if (isPending) return <Loading />;
  if (!session) return <Redirect href="/login" />;

  if (me.data && me.data.user.role !== "student") {
    return (
      <Screen>
        <View className="gap-4 pt-16">
          <Text className="text-xl font-bold text-foreground">O app é para alunos</Text>
          <Text className="text-base text-muted-foreground">
            Mentores e coordenação usam o painel web, com o radar de risco e o briefing
            pré-mentoria.
          </Text>
          <Button title="Sair" variant="outline" onPress={() => authClient.signOut()} />
        </View>
      </Screen>
    );
  }

  const primary = dark ? "#5cc4b8" : "#158078";
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: primary,
        tabBarInactiveTintColor: dark ? "#a0aaba" : "#657084",
        tabBarStyle: {
          backgroundColor: dark ? "#1d232d" : "#ffffff",
          borderTopColor: dark ? "#2e3643" : "#e2e7ec",
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Hoje",
          tabBarIcon: ({ color, size }) => <CalendarCheck color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="plano"
        options={{
          title: "Plano",
          tabBarIcon: ({ color, size }) => <ClipboardList color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="simulados"
        options={{
          title: "Simulados",
          tabBarIcon: ({ color, size }) => <NotebookPen color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="evolucao"
        options={{
          title: "Evolução",
          tabBarIcon: ({ color, size }) => <TrendingUp color={color} size={size} />,
        }}
      />
    </Tabs>
  );
}
