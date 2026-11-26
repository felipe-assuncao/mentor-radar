import { addDays, type RulePlanInput } from "@mentor-radar/core";
import { AREA_LABELS, AREAS, SUBJECTS, SUBJECT_LABELS } from "@mentor-radar/shared";

export const PLAN_SYSTEM_PROMPT = `Você monta planos de estudo semanais para alunos que se preparam para o ENEM (foco em Medicina).

Regras do plano:
- Cubra de segunda a domingo da semana informada (use exatamente as datas fornecidas).
- Respeite as horas disponíveis por dia (tolerância de 15 minutos). Domingo é leve: só revisão (até 90 minutos).
- Priorize as matérias em que o aluno tem dificuldade e a área com menor nota no último simulado.
- Inclua redação 2 vezes na semana.
- Não repita a mesma matéria no mesmo dia. Blocos entre 30 e 180 minutos.
- Títulos curtos e específicos (tópico do ENEM + atividade), ex.: "Estequiometria: teoria + 20 questões".
- Use apenas os identificadores de matéria permitidos.
- "rationale": 1 a 2 frases explicando as prioridades do plano para o mentor.`;

export function planUserPrompt(input: RulePlanInput, extraContext: string): string {
  const days = Array.from({ length: 7 }, (_, i) => addDays(input.weekStart, i));
  const scores = input.latestScores
    ? AREAS.map((a) => `${AREA_LABELS[a]} ${input.latestScores?.[a]}`).join(", ")
    : "sem simulados";
  return [
    `Semana: ${days[0]} (segunda) a ${days[6]} (domingo). Datas: ${days.join(", ")}.`,
    `Horas disponíveis por dia: ${input.dailyHours}.`,
    `Matérias com dificuldade: ${input.weakSubjects.map((s) => SUBJECT_LABELS[s]).join(", ") || "não informadas"}.`,
    `Último simulado: ${scores}. Nota alvo: ${input.targetScore ?? "não informada"}.`,
    `Identificadores de matéria permitidos: ${SUBJECTS.join(", ")}.`,
    "",
    "Contexto recente do aluno:",
    extraContext,
  ].join("\n");
}
