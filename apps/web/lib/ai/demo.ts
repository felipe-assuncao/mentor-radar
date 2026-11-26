import { addDays, formatDecimal, formatMinutes, mean } from "@mentor-radar/core";
import { AREAS, AREA_LABELS, type ActionItemsOutput, type Briefing } from "@mentor-radar/shared";
import type { RiskFactor } from "@mentor-radar/core";
import type { StudentAIContext } from "./context";

/**
 * "Modo demo": quando não há chave da API, o sistema gera os textos a partir dos
 * próprios dados do aluno, com regras. Assim a demonstração nunca quebra e não tem custo.
 */

type DemoInput = Pick<
  StudentAIContext,
  "name" | "student" | "history" | "risk" | "meetings" | "planCompletion" | "today"
>;

const QUESTIONS: Record<RiskFactor, string> = {
  inactivity: "O que aconteceu nos últimos dias que dificultou registrar e manter a rotina?",
  studyDrop: "Seu tempo de estudo caiu nesta semana — foi falta de tempo, cansaço ou desânimo?",
  mockTrend:
    "No último simulado, os erros na área que caiu foram mais por conteúdo, interpretação ou tempo de prova?",
  mood: "Como você está dormindo e lidando com a ansiedade nestas semanas?",
  planCompletion:
    "O plano da semana está realista para a sua rotina? O que mais atrapalhou cumprir as tarefas?",
  meetingGap:
    "Faz um tempo que não conversamos: o que mudou na sua rotina desde o último encontro?",
};

const ACTIONS: Record<RiskFactor, string> = {
  inactivity: "Combinar um check-in mínimo diário (mesmo de 5 minutos) e ativar o lembrete no app.",
  studyDrop:
    "Reduzir temporariamente a meta diária e reconstruir a constância com blocos de 50 minutos.",
  mockTrend:
    "Separar 2 sessões na semana só para revisar os erros da área que caiu, antes de avançar conteúdo.",
  mood: "Acolher o momento, revisar sono e pausas, e considerar encaminhar para o apoio psicopedagógico.",
  planCompletion:
    "Revisar o plano junto com o aluno, cortando tarefas e priorizando as matérias mais fracas.",
  meetingGap: "Agendar o próximo encontro ainda nesta semana e manter cadência semanal.",
};

const DEFAULT_QUESTIONS = [
  "Qual foi a sua maior conquista nos estudos desde o nosso último encontro?",
  "Qual matéria você sente que mais evoluiu, e qual ainda trava?",
  "Que meta concreta você quer bater até o próximo simulado?",
];

const DEFAULT_ACTIONS = [
  "Reconhecer a evolução e manter o plano atual, aumentando gradualmente o volume de questões.",
  "Propor um simulado completo cronometrado no fim de semana para treinar gestão de tempo.",
  "Definir uma meta de nota por área para o próximo simulado.",
];

export function demoBriefing(input: DemoInput): Briefing {
  const firstName = input.name.split(" ")[0] ?? input.name;
  const from = addDays(input.today, -13);
  const recent = input.history.checkins.filter((c) => c.date >= from);
  const totalMinutes = recent.reduce((s, c) => s + c.totalMinutes, 0);
  const avgMood = mean(recent.map((c) => c.mood));
  const questions = recent.reduce((s, c) => s + c.questionsDone, 0);
  const correct = recent.reduce((s, c) => s + c.questionsCorrect, 0);

  const summaryParts = [
    recent.length
      ? `${firstName} fez check-in em ${recent.length} dos últimos 14 dias, somando ${formatMinutes(totalMinutes)} de estudo e ${questions} questões${questions ? ` (${Math.round((correct / questions) * 100)}% de acerto)` : ""}.`
      : `${firstName} não registrou nenhum check-in nos últimos 14 dias.`,
  ];
  if (avgMood !== null) summaryParts.push(`Humor médio de ${formatDecimal(avgMood)} de 5.`);
  if (input.planCompletion !== null)
    summaryParts.push(
      `Concluiu ${Math.round(input.planCompletion * 100)}% das tarefas do plano que já venceram nesta semana.`,
    );
  const lastMeeting = input.meetings[0];
  if (lastMeeting)
    summaryParts.push(
      `No último encontro (${lastMeeting.date.slice(8, 10)}/${lastMeeting.date.slice(5, 7)}) o combinado foi: ${lastMeeting.notes.split("Combinamos:")[1]?.trim() ?? "acompanhar a rotina"}`,
    );

  const exams = input.history.exams;
  const last = exams.at(-1);
  const previous = exams.at(-2);
  let evolution = "Ainda não há simulados registrados para analisar a evolução.";
  if (last) {
    const best = AREAS.reduce((a, b) => (last.scores[b] > last.scores[a] ? b : a));
    const worst = AREAS.reduce((a, b) => (last.scores[b] < last.scores[a] ? b : a));
    const delta = previous ? last.average - previous.average : null;
    const target = input.student.targetScore;
    evolution = [
      `Média de ${last.average} no ${last.name}${delta === null ? "" : ` (${delta >= 0 ? "+" : ""}${delta} em relação ao anterior)`}.`,
      `Melhor área: ${AREA_LABELS[best]} (${last.scores[best]}); ponto de atenção: ${AREA_LABELS[worst]} (${last.scores[worst]}).`,
      target
        ? last.average >= target
          ? `Já está acima da nota alvo de ${target}.`
          : `Faltam ${target - last.average} pontos para a nota alvo de ${target}.`
        : "",
    ]
      .filter(Boolean)
      .join(" ");
  }

  const factors = input.risk.reasons.map((r) => r.factor as RiskFactor);
  const pickThree = (map: Record<RiskFactor, string>, defaults: string[]) =>
    [...factors.map((f) => map[f]), ...defaults]
      .filter((v, i, arr) => arr.indexOf(v) === i)
      .slice(0, 3);

  return {
    summary: summaryParts.join(" "),
    evolution,
    alerts: input.risk.reasons.slice(0, 4).map((r) => r.message),
    questions: pickThree(QUESTIONS, DEFAULT_QUESTIONS),
    actions: pickThree(ACTIONS, DEFAULT_ACTIONS),
  };
}

const ACTION_VERBS =
  /\b(fazer|refazer|revisar|enviar|mandar|assistir|montar|estudar|dormir|ler|praticar|conversar|agendar|resolver|treinar|organizar|marcar|corrigir|reescrever|separar|criar)\b/i;

/** Extrai tarefas de anotações livres usando heurísticas simples (modo demo). */
export function demoActionItems(notes: string): ActionItemsOutput {
  const fragments = notes
    .replace(/\n+/g, ". ")
    .split(/(?<=[.!?;])\s+|\s*[-•]\s+/)
    .flatMap((part) => part.split(/combinamos:?/i))
    .map((s) => s.trim().replace(/[.;]+$/, ""))
    .filter((s) => s.length >= 8 && ACTION_VERBS.test(s));

  const tasks = fragments.slice(0, 8).map((fragment) => {
    const mentorOwned = /\b(vou|irei|eu (mando|envio|passo)|mentor (vai|envia))\b/i.test(fragment);
    const title = fragment.replace(/^(e|que|o aluno vai|a aluna vai|vai)\s+/i, "");
    return {
      title: title.charAt(0).toUpperCase() + title.slice(1),
      owner: mentorOwned ? ("mentor" as const) : ("student" as const),
      dueInDays: /\bhoje\b/i.test(fragment) ? 0 : /amanh[ãa]/i.test(fragment) ? 1 : 7,
    };
  });
  return { tasks };
}

/** Transforma um texto pronto em stream, em pedaços, imitando a digitação do modelo. */
export function textToStream(text: string, delayMs = 0): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const chunks = text.match(/\S+\s*/g) ?? [text];
  let i = 0;
  return new ReadableStream({
    async pull(controller) {
      if (i >= chunks.length) {
        controller.close();
        return;
      }
      const size = delayMs ? 3 : chunks.length;
      controller.enqueue(encoder.encode(chunks.slice(i, i + size).join("")));
      i += size;
      if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
    },
  });
}
