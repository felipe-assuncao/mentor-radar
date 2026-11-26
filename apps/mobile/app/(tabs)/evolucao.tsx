import { formatMinutes } from "@mentor-radar/core";
import { useQuery } from "@tanstack/react-query";
import { View } from "react-native";
import { ConsistencyHeatmap, ScoreLineChart } from "@/components/charts";
import {
  Button,
  Card,
  ErrorState,
  Loading,
  Screen,
  SectionTitle,
  Stat,
  Title,
} from "@/components/ui";
import { api } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { shortDate } from "@/lib/dates";

export default function EvolutionScreen() {
  const evolution = useQuery({ queryKey: ["evolution"], queryFn: api.evolution });

  if (evolution.isPending) return <Loading />;
  if (evolution.isError) {
    return (
      <Screen>
        <Title>Evolução</Title>
        <ErrorState
          message="Não foi possível carregar sua evolução."
          onRetry={() => evolution.refetch()}
        />
      </Screen>
    );
  }

  const e = evolution.data;
  return (
    <Screen>
      <Title subtitle="Últimos 7 dias e histórico de simulados">Evolução</Title>
      <View className="flex-row flex-wrap gap-3">
        <Stat
          label="Estudo · 7d"
          value={formatMinutes(e.last7.minutes)}
          hint={`${formatMinutes(e.last7.minutes / 7)}/dia`}
        />
        <Stat
          label="Acerto · 7d"
          value={e.last7.accuracy === null ? "—" : `${Math.round(e.last7.accuracy * 100)}%`}
          hint={`${e.last7.questions} questões`}
        />
        <Stat label="Sequência" value={`${e.streak} dias`} />
        <Stat
          label="Meta"
          value={e.targetScore ? String(e.targetScore) : "—"}
          hint={
            e.gapToTarget === null
              ? undefined
              : e.gapToTarget > 0
                ? `faltam ${e.gapToTarget}`
                : "meta atingida!"
          }
        />
      </View>
      <Card>
        <SectionTitle>Média nos simulados</SectionTitle>
        <ScoreLineChart
          points={e.scoresOverTime.map((s) => ({ label: shortDate(s.date), value: s.average }))}
          target={e.targetScore}
        />
      </Card>
      <Card>
        <SectionTitle>Constância</SectionTitle>
        <ConsistencyHeatmap data={e.heatmap} />
      </Card>
      <Button title="Sair da conta" variant="ghost" onPress={() => authClient.signOut()} />
    </Screen>
  );
}
