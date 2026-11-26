import { AREAS, AREA_LABELS, mockExamInput, type Area } from "@mentor-radar/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { Banner, Button, Card, Loading, Screen, SectionTitle, Title } from "@/components/ui";
import { api, ApiRequestError } from "@/lib/api";
import { localToday, shortDate } from "@/lib/dates";

export default function ExamsScreen() {
  const queryClient = useQueryClient();
  const exams = useQuery({ queryKey: ["exams"], queryFn: api.exams });
  const [scores, setScores] = useState<Record<Area, string>>({
    linguagens: "",
    humanas: "",
    natureza: "",
    matematica: "",
    redacao: "",
  });
  const [feedback, setFeedback] = useState<{ tone: "success" | "danger"; text: string } | null>(
    null,
  );

  const save = useMutation({
    mutationFn: api.saveExam,
    onSuccess: async (exam) => {
      setFeedback({ tone: "success", text: `Simulado registrado — média ${exam.average}.` });
      setScores({ linguagens: "", humanas: "", natureza: "", matematica: "", redacao: "" });
      await queryClient.invalidateQueries();
    },
    onError: (error) =>
      setFeedback({
        tone: "danger",
        text: error instanceof ApiRequestError ? error.message : "Sem conexão. Tente de novo.",
      }),
  });

  const submit = () => {
    setFeedback(null);
    const parsed = mockExamInput.safeParse({
      date: localToday(),
      name: `Simulado ENEM ${(exams.data?.length ?? 0) + 1}`,
      ...Object.fromEntries(AREAS.map((a) => [a, Number(scores[a])])),
    });
    if (!parsed.success || AREAS.some((a) => scores[a] === "")) {
      setFeedback({ tone: "danger", text: "Preencha as cinco notas (0 a 1000)." });
      return;
    }
    save.mutate(parsed.data);
  };

  return (
    <Screen>
      <Title subtitle="Registre as notas por área para acompanhar a evolução.">Simulados</Title>
      <Card>
        <SectionTitle>Novo simulado (hoje)</SectionTitle>
        <View className="flex-row flex-wrap gap-3">
          {AREAS.map((area) => (
            <View key={area} className="min-w-[30%] flex-1 gap-1">
              <Text className="text-xs text-muted-foreground">{AREA_LABELS[area]}</Text>
              <TextInput
                accessibilityLabel={`Nota de ${AREA_LABELS[area]}`}
                keyboardType="number-pad"
                maxLength={4}
                value={scores[area]}
                onChangeText={(v) => setScores((s) => ({ ...s, [area]: v.replace(/\D/g, "") }))}
                placeholder="0–1000"
                className="h-12 rounded-xl border border-border bg-background px-3 text-base text-foreground"
              />
            </View>
          ))}
        </View>
        {feedback ? <Banner tone={feedback.tone}>{feedback.text}</Banner> : null}
        <Button title="Registrar simulado" onPress={submit} loading={save.isPending} />
      </Card>

      <SectionTitle>Histórico</SectionTitle>
      {exams.isPending ? (
        <Loading />
      ) : (
        exams.data?.map((exam) => (
          <Card key={exam.id}>
            <View className="flex-row items-center justify-between">
              <View>
                <Text className="font-semibold text-foreground">{exam.name}</Text>
                <Text className="text-xs text-muted-foreground">{shortDate(exam.date)}</Text>
              </View>
              <Text className="text-2xl font-bold text-primary">{exam.average}</Text>
            </View>
            <View className="flex-row justify-between">
              {AREAS.map((a) => (
                <View key={a} className="items-center">
                  <Text className="text-[10px] uppercase text-muted-foreground">
                    {AREA_LABELS[a].slice(0, 3)}
                  </Text>
                  <Text className="text-sm font-medium text-foreground">{exam.scores[a]}</Text>
                </View>
              ))}
            </View>
          </Card>
        ))
      )}
    </Screen>
  );
}
