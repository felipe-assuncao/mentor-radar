import {
  AREAS,
  AREA_LABELS,
  SUBJECTS,
  SUBJECT_AREA,
  SUBJECT_LABELS,
  type Area,
  type PlanItemDraft,
  type Subject,
  type WeeklyPlanDraft,
} from "@mentor-radar/shared";
import { addDays } from "./dates";

const TOPICS: Record<Subject, readonly string[]> = {
  matematica: [
    "Funções do 1º e 2º grau + 20 questões",
    "Geometria plana: áreas e semelhança",
    "Estatística: média, moda, mediana",
    "Porcentagem e juros compostos",
    "Probabilidade e análise combinatória",
    "Geometria espacial: volumes",
  ],
  fisica: [
    "Cinemática: revisão + lista ENEM",
    "Leis de Newton e aplicações",
    "Eletrodinâmica: circuitos simples",
    "Ondulatória e óptica",
    "Energia e trabalho",
  ],
  quimica: [
    "Estequiometria: lista de exercícios",
    "Química orgânica: funções",
    "Soluções e concentrações",
    "Termoquímica e cinética",
    "Eletroquímica: pilhas",
  ],
  biologia: [
    "Ecologia: cadeias e ciclos",
    "Genética: 1ª e 2ª lei de Mendel",
    "Citologia e metabolismo energético",
    "Fisiologia humana: sistemas",
    "Evolução e biotecnologia",
  ],
  portugues: [
    "Interpretação de texto: 25 questões",
    "Gramática contextualizada",
    "Funções da linguagem e gêneros",
    "Variação linguística",
  ],
  literatura: ["Modernismo brasileiro", "Romantismo e Realismo", "Literatura contemporânea"],
  ingles: ["Interpretação em inglês: 15 questões", "Vocabulário e falsos cognatos"],
  historia: [
    "Brasil República: Era Vargas",
    "Ditadura militar e redemocratização",
    "Brasil Colônia e escravidão",
    "Revoluções e mundo contemporâneo",
  ],
  geografia: [
    "Geopolítica e globalização",
    "Climatologia e questões ambientais",
    "Urbanização brasileira",
    "Cartografia e escalas",
  ],
  filosofia: ["Ética e filosofia política", "Filosofia moderna: contratualistas"],
  sociologia: ["Movimentos sociais e cidadania", "Trabalho e sociedade"],
  redacao: [
    "Redação completa com tema inédito",
    "Repertório sociocultural + proposta de intervenção",
    "Reescrita da última redação corrigida",
  ],
};

const BASE_SUBJECTS: readonly Subject[] = [
  "matematica",
  "biologia",
  "quimica",
  "fisica",
  "portugues",
  "historia",
  "geografia",
  "literatura",
  "filosofia",
  "sociologia",
  "ingles",
];

export interface RulePlanInput {
  weekStart: string;
  weakSubjects: readonly Subject[];
  dailyHours: number;
  latestScores: Record<Area, number> | null;
  targetScore: number | null;
}

function weakestArea(scores: Record<Area, number> | null): Area | null {
  if (!scores) return null;
  return AREAS.filter((a) => a !== "redacao").reduce(
    (low, a) => (scores[a] < scores[low] ? a : low),
    "linguagens" as Area,
  );
}

/**
 * Gera um plano semanal com regras simples e determinísticas.
 * Usado no modo demo (sem chave de IA) e como plano de reserva se a IA falhar.
 *
 * Distribuição: matérias fracas e a área com menor nota ganham mais peso;
 * redação aparece duas vezes na semana; domingo é revisão leve.
 */
export function generateRulePlan(input: RulePlanInput): WeeklyPlanDraft {
  const dailyMinutes = Math.round(Math.min(8, Math.max(1, input.dailyHours)) * 60);
  const lowArea = weakestArea(input.latestScores);

  const weight = new Map<Subject, number>();
  for (const subject of SUBJECTS) {
    if (subject === "redacao") continue;
    let w = BASE_SUBJECTS.includes(subject) ? 1 : 0;
    if (["matematica", "biologia", "quimica", "fisica"].includes(subject)) w += 0.5; // peso alto em Medicina
    if (input.weakSubjects.includes(subject)) w += 2;
    if (lowArea && SUBJECT_AREA[subject] === lowArea) w += 1.5;
    if (w > 0) weight.set(subject, w);
  }

  const credit = new Map<Subject, number>([...weight.keys()].map((s) => [s, 0]));
  const topicIndex = new Map<Subject, number>();
  const nextTopic = (subject: Subject) => {
    const topics = TOPICS[subject];
    const i = topicIndex.get(subject) ?? 0;
    topicIndex.set(subject, i + 1);
    return topics[i % topics.length] ?? SUBJECT_LABELS[subject];
  };

  // Escalonamento por "crédito acumulado": quem tem mais peso aparece mais vezes, sem repetir no mesmo dia.
  const pickSubject = (usedToday: Set<Subject>): Subject => {
    for (const [s, w] of weight) credit.set(s, (credit.get(s) ?? 0) + w);
    let best: Subject | null = null;
    for (const [s, c] of credit) {
      if (usedToday.has(s)) continue;
      if (best === null || c > (credit.get(best) ?? 0)) best = s;
    }
    const chosen = best ?? "matematica";
    const totalWeight = [...weight.values()].reduce((a, b) => a + b, 0);
    credit.set(chosen, (credit.get(chosen) ?? 0) - totalWeight);
    return chosen;
  };

  const items: PlanItemDraft[] = [];
  for (let day = 0; day < 6; day++) {
    const date = addDays(input.weekStart, day);
    const usedToday = new Set<Subject>();
    let remaining = dailyMinutes;

    if (day === 1 || day === 4) {
      const minutes = Math.min(90, remaining);
      items.push({ date, subject: "redacao", title: nextTopic("redacao"), minutes });
      usedToday.add("redacao");
      remaining -= minutes;
    }

    const blocks = Math.max(1, Math.min(4, Math.round(remaining / 90)));
    for (let b = 0; b < blocks && remaining >= 15; b++) {
      const minutes = Math.max(15, Math.min(180, Math.round(remaining / (blocks - b) / 5) * 5));
      const subject = pickSubject(usedToday);
      usedToday.add(subject);
      items.push({ date, subject, title: nextTopic(subject), minutes });
      remaining -= minutes;
    }
  }

  const sunday = addDays(input.weekStart, 6);
  const reviewSubject = input.weakSubjects[0] ?? "matematica";
  items.push({
    date: sunday,
    subject: reviewSubject,
    title: `Revisão da semana: erros de ${SUBJECT_LABELS[reviewSubject]}`,
    minutes: 60,
  });

  const focus = [
    ...input.weakSubjects.slice(0, 3).map((s) => SUBJECT_LABELS[s]),
    ...(lowArea ? [`área de ${AREA_LABELS[lowArea]}`] : []),
  ];
  const rationale = focus.length
    ? `Plano com ${Math.round(dailyMinutes / 60)}h/dia, priorizando ${focus.join(", ")}. Redação duas vezes na semana e domingo reservado para revisar os erros.`
    : `Plano equilibrado com ${Math.round(dailyMinutes / 60)}h/dia, mais peso nas matérias de Natureza e Matemática, redação duas vezes na semana e revisão no domingo.`;

  return { rationale, items };
}
