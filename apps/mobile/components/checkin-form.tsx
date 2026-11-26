import { formatMinutes } from "@mentor-radar/core";
import {
  checkinInput,
  MOOD_LABELS,
  SUBJECTS,
  SUBJECT_LABELS,
  type CheckinInput,
  type Subject,
} from "@mentor-radar/shared";
import { useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Banner, Button, Card, SectionTitle } from "./ui";

const MOOD_FACES: Record<number, string> = { 1: "😣", 2: "😕", 3: "😐", 4: "🙂", 5: "😄" };

interface Props {
  date: string;
  weakSubjects: Subject[];
  initial?: Partial<CheckinInput>;
  /** Devolve "sent" se chegou ao servidor ou "queued" se ficou na fila offline. */
  onSubmit: (input: CheckinInput) => Promise<"sent" | "queued">;
}

/** Formulário de check-in: pensado para ser preenchido em menos de 30 segundos com o polegar. */
export function CheckinForm({ date, weakSubjects, initial, onSubmit }: Props) {
  const [subjects, setSubjects] = useState<Map<Subject, number>>(
    () => new Map(initial?.subjects?.map((s) => [s.subject, s.minutes]) ?? []),
  );
  const [questionsDone, setQuestionsDone] = useState(String(initial?.questionsDone ?? ""));
  const [questionsCorrect, setQuestionsCorrect] = useState(String(initial?.questionsCorrect ?? ""));
  const [mood, setMood] = useState(initial?.mood ?? 0);
  const [note, setNote] = useState(initial?.note ?? "");
  const [status, setStatus] = useState<"idle" | "saving" | "sent" | "queued">("idle");
  const [error, setError] = useState<string | null>(null);

  const ordered = useMemo(
    () => [...weakSubjects, ...SUBJECTS.filter((s) => !weakSubjects.includes(s))],
    [weakSubjects],
  );
  const total = [...subjects.values()].reduce((a, b) => a + b, 0);

  const toggle = (subject: Subject) =>
    setSubjects((current) => {
      const next = new Map(current);
      if (next.has(subject)) next.delete(subject);
      else next.set(subject, 60);
      return next;
    });

  const adjust = (subject: Subject, delta: number) =>
    setSubjects((current) => {
      const next = new Map(current);
      const value = (next.get(subject) ?? 0) + delta;
      if (value <= 0) next.delete(subject);
      else next.set(subject, Math.min(720, value));
      return next;
    });

  const submit = async () => {
    setError(null);
    const parsed = checkinInput.safeParse({
      date,
      subjects: [...subjects.entries()].map(([subject, minutes]) => ({ subject, minutes })),
      questionsDone: Number(questionsDone || 0),
      questionsCorrect: Number(questionsCorrect || 0),
      mood,
      note: note.trim() || undefined,
    });
    if (!mood) {
      setError("Escolha como foi o seu dia.");
      return;
    }
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Confira os dados.");
      return;
    }
    setStatus("saving");
    try {
      setStatus(await onSubmit(parsed.data));
    } catch (err) {
      setStatus("idle");
      setError(err instanceof Error ? err.message : "Não foi possível salvar.");
    }
  };

  if (status === "sent" || status === "queued") {
    return (
      <Card className="items-center py-8">
        <Text className="text-4xl">{status === "sent" ? "✅" : "📶"}</Text>
        <Text className="text-lg font-semibold text-foreground">
          {status === "sent" ? "Check-in registrado!" : "Salvo no aparelho"}
        </Text>
        <Text className="text-center text-sm text-muted-foreground">
          {status === "sent"
            ? `${formatMinutes(total)} de estudo. Seu mentor já consegue ver.`
            : "Você está sem internet. Vamos enviar automaticamente quando a conexão voltar."}
        </Text>
        <Button title="Editar" variant="outline" onPress={() => setStatus("idle")} />
      </Card>
    );
  }

  return (
    <View className="gap-4">
      <Card>
        <View className="flex-row items-center justify-between">
          <SectionTitle>O que você estudou?</SectionTitle>
          <Text className="text-sm text-muted-foreground" testID="total-minutes">
            {formatMinutes(total)}
          </Text>
        </View>
        <View className="flex-row flex-wrap gap-2">
          {ordered.map((subject) => {
            const minutes = subjects.get(subject);
            const selected = minutes !== undefined;
            return (
              <View
                key={subject}
                className={`rounded-xl border ${selected ? "border-primary bg-accent" : "border-border"}`}
              >
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={SUBJECT_LABELS[subject]}
                  onPress={() => toggle(subject)}
                  className="px-3 py-2"
                >
                  <Text
                    className={`text-sm ${selected ? "font-semibold text-accent-foreground" : "text-foreground"}`}
                  >
                    {SUBJECT_LABELS[subject]}
                    {weakSubjects.includes(subject) ? " •" : ""}
                  </Text>
                </Pressable>
                {selected ? (
                  <View className="flex-row items-center justify-between gap-1 px-2 pb-2">
                    <Pressable
                      accessibilityLabel={`Menos 15 minutos de ${SUBJECT_LABELS[subject]}`}
                      onPress={() => adjust(subject, -15)}
                      className="h-8 w-8 items-center justify-center rounded-lg bg-card"
                    >
                      <Text className="text-lg text-foreground">−</Text>
                    </Pressable>
                    <Text className="text-sm text-accent-foreground">
                      {formatMinutes(minutes ?? 0)}
                    </Text>
                    <Pressable
                      accessibilityLabel={`Mais 15 minutos de ${SUBJECT_LABELS[subject]}`}
                      onPress={() => adjust(subject, 15)}
                      className="h-8 w-8 items-center justify-center rounded-lg bg-card"
                    >
                      <Text className="text-lg text-foreground">+</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      </Card>

      <Card>
        <SectionTitle>Questões</SectionTitle>
        <View className="flex-row gap-3">
          <View className="flex-1 gap-1">
            <Text className="text-xs text-muted-foreground">Feitas</Text>
            <TextInput
              accessibilityLabel="Questões feitas"
              keyboardType="number-pad"
              value={questionsDone}
              onChangeText={setQuestionsDone}
              placeholder="0"
              className="h-12 rounded-xl border border-border bg-background px-3 text-base text-foreground"
            />
          </View>
          <View className="flex-1 gap-1">
            <Text className="text-xs text-muted-foreground">Certas</Text>
            <TextInput
              accessibilityLabel="Questões certas"
              keyboardType="number-pad"
              value={questionsCorrect}
              onChangeText={setQuestionsCorrect}
              placeholder="0"
              className="h-12 rounded-xl border border-border bg-background px-3 text-base text-foreground"
            />
          </View>
        </View>
      </Card>

      <Card>
        <SectionTitle>Como foi o seu dia?</SectionTitle>
        <View className="flex-row justify-between gap-2" accessibilityRole="radiogroup">
          {[1, 2, 3, 4, 5].map((value) => (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityLabel={MOOD_LABELS[value]}
              accessibilityState={{ selected: mood === value }}
              onPress={() => setMood(value)}
              className={`flex-1 items-center gap-1 rounded-xl border py-3 ${mood === value ? "border-primary bg-accent" : "border-border"}`}
            >
              <Text className="text-2xl">{MOOD_FACES[value]}</Text>
              <Text className="text-[11px] text-muted-foreground">{MOOD_LABELS[value]}</Text>
            </Pressable>
          ))}
        </View>
        <TextInput
          accessibilityLabel="Observação"
          value={note}
          onChangeText={setNote}
          maxLength={280}
          placeholder="Quer contar algo? (opcional)"
          multiline
          className="min-h-16 rounded-xl border border-border bg-background px-3 py-2 text-base text-foreground"
        />
      </Card>

      {error ? <Banner tone="danger">{error}</Banner> : null}
      <Button
        title="Salvar check-in"
        onPress={submit}
        loading={status === "saving"}
        testID="submit-checkin"
      />
    </View>
  );
}
