import { formatMinutes } from "@mentor-radar/core";
import { SUBJECT_LABELS, type WeeklyPlanDTO } from "@mentor-radar/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pressable, Text, View } from "react-native";
import { Banner, Card, ErrorState, Loading, Screen, Title } from "@/components/ui";
import { api } from "@/lib/api";
import { localToday, shortWeekday } from "@/lib/dates";

export default function PlanScreen() {
  const queryClient = useQueryClient();
  const today = localToday();
  const plan = useQuery({ queryKey: ["plan"], queryFn: api.currentPlan });

  const toggle = useMutation({
    mutationFn: ({ id, done }: { id: string; done: boolean }) => api.togglePlanItem(id, done),
    // Atualização otimista: marca na hora e desfaz se o servidor recusar.
    onMutate: async ({ id, done }) => {
      await queryClient.cancelQueries({ queryKey: ["plan"] });
      const previous = queryClient.getQueryData<{ plan: WeeklyPlanDTO | null }>(["plan"]);
      queryClient.setQueryData<{ plan: WeeklyPlanDTO | null }>(["plan"], (old) =>
        old?.plan
          ? {
              plan: {
                ...old.plan,
                items: old.plan.items.map((i) => (i.id === id ? { ...i, done } : i)),
              },
            }
          : old,
      );
      return { previous };
    },
    onError: (_error, _vars, context) => queryClient.setQueryData(["plan"], context?.previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["evolution"] }),
  });

  if (plan.isPending) return <Loading />;
  if (plan.isError) {
    return (
      <Screen>
        <Title>Plano da semana</Title>
        <ErrorState message="Não foi possível carregar o plano." onRetry={() => plan.refetch()} />
      </Screen>
    );
  }

  const data = plan.data.plan;
  if (!data) {
    return (
      <Screen>
        <Title>Plano da semana</Title>
        <Banner tone="info">
          Seu mentor ainda não aprovou o plano desta semana. Assim que ele aprovar, as tarefas
          aparecem aqui.
        </Banner>
      </Screen>
    );
  }

  const days = [...new Set(data.items.map((i) => i.date))];
  const done = data.items.filter((i) => i.done).length;

  return (
    <Screen>
      <Title subtitle={`${done} de ${data.items.length} tarefas concluídas`}>Plano da semana</Title>
      <View className="h-2 overflow-hidden rounded-full bg-muted">
        <View
          className="h-full rounded-full bg-success"
          style={{ width: `${(done / Math.max(1, data.items.length)) * 100}%` }}
        />
      </View>
      {data.rationale ? <Banner tone="info">{data.rationale}</Banner> : null}
      {days.map((date) => (
        <Card key={date} className={date === today ? "border-primary" : ""}>
          <Text className="font-semibold capitalize text-foreground">
            {shortWeekday(date)}
            {date === today ? "  · hoje" : ""}
          </Text>
          {data.items
            .filter((i) => i.date === date)
            .map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: item.done }}
                accessibilityLabel={item.title}
                onPress={() => toggle.mutate({ id: item.id, done: !item.done })}
                className="flex-row items-center gap-3 rounded-xl border border-border p-3 active:opacity-70"
              >
                <View
                  className={`h-6 w-6 items-center justify-center rounded-md border-2 ${item.done ? "border-success bg-success" : "border-border"}`}
                >
                  {item.done ? <Text className="text-xs font-bold text-white">✓</Text> : null}
                </View>
                <View className="flex-1">
                  <Text
                    className={`text-sm font-medium ${item.done ? "text-muted-foreground line-through" : "text-foreground"}`}
                  >
                    {item.title}
                  </Text>
                  <Text className="text-xs text-muted-foreground">
                    {SUBJECT_LABELS[item.subject]} · {formatMinutes(item.minutes)}
                  </Text>
                </View>
              </Pressable>
            ))}
        </Card>
      ))}
      {toggle.isError ? (
        <Banner tone="danger">Não foi possível salvar. Tente de novo.</Banner>
      ) : null}
    </Screen>
  );
}
