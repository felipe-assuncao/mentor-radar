import { estimateTriScore } from "@mentor-radar/core";
import {
  AREAS,
  AREA_LABELS,
  EXAM_MODE_LABELS,
  EXAM_MODES,
  mockExamInput,
  OBJECTIVE_AREAS,
  QUESTIONS_PER_AREA,
  type Area,
  type ExamMode,
  type ObjectiveArea,
} from "@mentor-radar/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Banner, Button, Card, Loading, Screen, SectionTitle, Title } from "@/components/ui";
import { api, ApiRequestError } from "@/lib/api";
import { localToday, shortDate } from "@/lib/dates";

const EMPTY: Record<Area, string> = {
  linguagens: "",
  humanas: "",
  natureza: "",
  matematica: "",
  redacao: "",
};

function estimateFor(area: ObjectiveArea, raw: string) {
  if (raw === "") return null;
  const hits = Number(raw);
  return hits >= 0 && hits <= QUESTIONS_PER_AREA ? estimateTriScore(area, hits) : null;
}

export default function ExamsScreen() {
  const queryClient = useQueryClient();
  const exams = useQuery({ queryKey: ["exams"], queryFn: api.exams });
  const [mode, setMode] = useState<ExamMode>("hits");
  const [values, setValues] = useState<Record<Area, string>>(EMPTY);
  const [feedback, setFeedback] = useState<{ tone: "success" | "danger"; text: string } | null>(
    null,
  );

  const save = useMutation({
    mutationFn: api.saveExam,
    onSuccess: async (exam) => {
      const estimated = exam.mode === "hits" ? " (estimada pelos acertos)" : "";
      setFeedback({
        tone: "success",
        text: `Simulado registrado — média ${exam.average}${estimated}.`,
      });
      setValues(EMPTY);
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
    const base = {
      date: localToday(),
      name: `Simulado ENEM ${(exams.data?.length ?? 0) + 1}`,
      redacao: Number(values.redacao),
    };
    const objective = Object.fromEntries(OBJECTIVE_AREAS.map((a) => [a, Number(values[a])]));
    const parsed = mockExamInput.safeParse(
      mode === "hits" ? { ...base, mode, hits: objective } : { ...base, mode, ...objective },
    );
    if (!parsed.success || AREAS.some((a) => values[a] === "")) {
      setFeedback({
        tone: "danger",
        text:
          mode === "hits"
            ? `Preencha os acertos (0 a ${QUESTIONS_PER_AREA}) e a nota da redação.`
            : "Preencha as cinco notas (0 a 1000).",
      });
      return;
    }
    save.mutate(parsed.data);
  };

  return (
    <Screen>
      <Title subtitle="Registre os acertos ou a nota TRI de cada área.">Simulados</Title>
      <Card>
        <SectionTitle>Novo simulado (hoje)</SectionTitle>
        <View className="flex-row rounded-xl bg-muted p-1" accessibilityRole="radiogroup">
          {EXAM_MODES.map((option) => (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityState={{ checked: mode === option }}
              onPress={() => {
                setMode(option);
                setValues(EMPTY);
                setFeedback(null);
              }}
              className={`flex-1 items-center rounded-lg py-2 ${mode === option ? "bg-card" : ""}`}
            >
              <Text
                className={`text-sm font-medium ${mode === option ? "text-foreground" : "text-muted-foreground"}`}
              >
                {EXAM_MODE_LABELS[option]}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text className="text-xs text-muted-foreground">
          {mode === "hits"
            ? `Quantas das ${QUESTIONS_PER_AREA} questões você acertou em cada área. A nota TRI é uma estimativa (a oficial depende de quais questões você acertou).`
            : "Use quando o simulado já informa a nota TRI de cada área."}
        </Text>
        <View className="flex-row flex-wrap gap-3">
          {AREAS.map((area) => {
            const isHits = mode === "hits" && area !== "redacao";
            const estimate = isHits ? estimateFor(area, values[area]) : null;
            return (
              <View key={area} className="min-w-[30%] flex-1 gap-1">
                <Text className="text-xs text-muted-foreground">{AREA_LABELS[area]}</Text>
                <TextInput
                  accessibilityLabel={
                    isHits ? `Acertos em ${AREA_LABELS[area]}` : `Nota de ${AREA_LABELS[area]}`
                  }
                  keyboardType="number-pad"
                  maxLength={isHits ? 2 : 4}
                  value={values[area]}
                  onChangeText={(v) => setValues((s) => ({ ...s, [area]: v.replace(/\D/g, "") }))}
                  placeholder={isHits ? `0–${QUESTIONS_PER_AREA}` : "0–1000"}
                  className="h-12 rounded-xl border border-border bg-background px-3 text-base text-foreground"
                />
                {isHits ? (
                  <Text className="text-[11px] text-muted-foreground">
                    {estimate ? `TRI ≈ ${estimate.score} (${estimate.low}–${estimate.high})` : " "}
                  </Text>
                ) : null}
              </View>
            );
          })}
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
                <Text className="text-xs text-muted-foreground">
                  {shortDate(exam.date)} ·{" "}
                  {exam.mode === "hits" ? "por acertos (TRI estimada)" : "nota TRI"}
                </Text>
              </View>
              <Text className="text-2xl font-bold text-primary">
                {exam.mode === "hits" ? "≈" : ""}
                {exam.average}
              </Text>
            </View>
            <View className="flex-row justify-between">
              {AREAS.map((a) => {
                const hits = a === "redacao" ? undefined : exam.hits?.[a];
                return (
                  <View key={a} className="items-center">
                    <Text className="text-[10px] uppercase text-muted-foreground">
                      {AREA_LABELS[a].slice(0, 3)}
                    </Text>
                    <Text className="text-sm font-medium text-foreground">{exam.scores[a]}</Text>
                    {hits !== undefined ? (
                      <Text className="text-[10px] text-muted-foreground">
                        {hits}/{QUESTIONS_PER_AREA}
                      </Text>
                    ) : null}
                  </View>
                );
              })}
            </View>
          </Card>
        ))
      )}
    </Screen>
  );
}
