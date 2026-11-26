import { useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CheckinForm } from "@/components/checkin-form";
import { Banner, ErrorState, Loading, Stat, Title } from "@/components/ui";
import { api } from "@/lib/api";
import { localToday } from "@/lib/dates";
import { outbox, useOutboxSync } from "@/lib/offline";

export default function TodayScreen() {
  const queryClient = useQueryClient();
  const today = localToday();
  const me = useQuery({ queryKey: ["me"], queryFn: api.me });
  const evolution = useQuery({ queryKey: ["evolution"], queryFn: api.evolution });
  const checkins = useQuery({ queryKey: ["checkins"], queryFn: () => api.checkins(1) });
  const { pending, refresh, sync } = useOutboxSync();

  const loading = me.isPending || checkins.isPending;
  const todays = checkins.data?.find((c) => c.date === today);
  const firstName = me.data?.user.name.split(" ")[0] ?? "";

  const onRefresh = async () => {
    await sync();
    await queryClient.invalidateQueries();
  };

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-background">
      <ScrollView
        contentContainerClassName="gap-4 px-4 pb-10 pt-2"
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={evolution.isFetching && !evolution.isPending}
            onRefresh={onRefresh}
          />
        }
      >
        <Title
          subtitle={me.data?.student?.mentor ? `Mentor: ${me.data.student.mentor.name}` : undefined}
        >
          {firstName ? `Olá, ${firstName}!` : "Olá!"}
        </Title>

        {pending > 0 ? (
          <Banner tone="warning">{`${pending} check-in(s) salvo(s) no aparelho, aguardando internet.`}</Banner>
        ) : null}

        {evolution.data ? (
          <View className="flex-row flex-wrap gap-3">
            <Stat label="Sequência" value={`${evolution.data.streak} dias`} />
            <Stat
              label="Último simulado"
              value={evolution.data.latestAverage ? String(evolution.data.latestAverage) : "—"}
              hint={
                evolution.data.gapToTarget && evolution.data.gapToTarget > 0
                  ? `faltam ${evolution.data.gapToTarget}`
                  : undefined
              }
            />
          </View>
        ) : null}

        {loading ? (
          <Loading />
        ) : me.isError ? (
          <ErrorState
            message="Não foi possível carregar seus dados."
            onRetry={() => me.refetch()}
          />
        ) : (
          <>
            <Text className="text-lg font-semibold text-foreground">
              {todays ? "Check-in de hoje (editar)" : "Check-in de hoje"}
            </Text>
            <CheckinForm
              key={todays?.id ?? "new"}
              date={today}
              weakSubjects={me.data?.student?.weakSubjects ?? []}
              initial={todays ? { ...todays, note: todays.note ?? undefined } : undefined}
              onSubmit={async (input) => {
                const result = await outbox.submit(input);
                await refresh();
                if (result === "sent") await queryClient.invalidateQueries();
                return result;
              }}
            />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
