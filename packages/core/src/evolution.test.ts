import { describe, expect, it } from "vitest";
import { addDays, daysBetween, startOfWeek, todayISO } from "./dates";
import {
  averageScore,
  buildHeatmap,
  computeStreak,
  planCompletionToDate,
  windowStats,
} from "./evolution";
import { formatMinutes } from "./format";
import { generateRulePlan } from "./planning";
import { linearRegressionSlope } from "./stats";
import { weeklyPlanDraft } from "@mentor-radar/shared";

const TODAY = "2026-11-26"; // quinta-feira

describe("datas", () => {
  it("calcula diferença de dias atravessando meses e anos", () => {
    expect(daysBetween("2026-12-30", "2027-01-02")).toBe(3);
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("startOfWeek devolve a segunda-feira", () => {
    expect(startOfWeek(TODAY)).toBe("2026-11-23");
    expect(startOfWeek("2026-11-29")).toBe("2026-11-23"); // domingo
    expect(startOfWeek("2026-11-23")).toBe("2026-11-23");
  });

  it("todayISO usa o fuso de Natal", () => {
    // 01:30 UTC do dia 27 ainda é dia 26 em UTC-3
    expect(todayISO("America/Fortaleza", new Date("2026-11-27T01:30:00Z"))).toBe("2026-11-26");
  });
});

describe("computeStreak", () => {
  const days = (n: number, offset = 0) =>
    Array.from({ length: n }, (_, i) => addDays(TODAY, -(i + offset)));

  it("conta dias seguidos até hoje", () => {
    expect(computeStreak(days(5), TODAY)).toBe(5);
  });

  it("mantém a sequência se o check-in de hoje ainda não foi feito", () => {
    expect(computeStreak(days(4, 1), TODAY)).toBe(4);
  });

  it("zera se faltou ontem e hoje", () => {
    expect(computeStreak(days(4, 2), TODAY)).toBe(0);
  });
});

describe("buildHeatmap", () => {
  it("gera um ponto por dia terminando hoje", () => {
    const map = buildHeatmap([{ date: TODAY, minutes: 90 }], TODAY, 7);
    expect(map).toHaveLength(7);
    expect(map.at(-1)).toEqual({ date: TODAY, minutes: 90 });
    expect(map[0]?.minutes).toBe(0);
  });
});

describe("estatísticas", () => {
  it("averageScore faz a média das 5 áreas", () => {
    expect(
      averageScore({ linguagens: 600, humanas: 600, natureza: 600, matematica: 600, redacao: 900 }),
    ).toBe(660);
  });

  it("slope de série constante é zero e de série crescente é positivo", () => {
    expect(linearRegressionSlope([5, 5, 5])).toBe(0);
    expect(linearRegressionSlope([1, 2, 3, 4])).toBeCloseTo(1);
    expect(linearRegressionSlope([7])).toBe(0);
  });

  it("windowStats calcula acurácia e humor da janela", () => {
    const stats = windowStats(
      [
        { date: TODAY, minutes: 60, questionsDone: 20, questionsCorrect: 15, mood: 4 },
        { date: addDays(TODAY, -1), minutes: 30, questionsDone: 20, questionsCorrect: 13, mood: 3 },
        {
          date: addDays(TODAY, -10),
          minutes: 300,
          questionsDone: 100,
          questionsCorrect: 0,
          mood: 1,
        },
      ],
      TODAY,
    );
    expect(stats).toEqual({ days: 2, minutes: 90, questions: 40, accuracy: 0.7, mood: 3.5 });
  });

  it("planCompletionToDate só considera tarefas vencidas", () => {
    const items = [
      { date: addDays(TODAY, -1), done: true },
      { date: TODAY, done: false },
      { date: addDays(TODAY, 2), done: false },
    ];
    expect(planCompletionToDate(items, TODAY)).toBe(0.5);
    expect(planCompletionToDate(items, addDays(TODAY, -5))).toBeNull();
  });

  it("formatMinutes", () => {
    expect(formatMinutes(45)).toBe("45min");
    expect(formatMinutes(120)).toBe("2h");
    expect(formatMinutes(125)).toBe("2h05");
  });
});

describe("generateRulePlan", () => {
  const plan = generateRulePlan({
    weekStart: "2026-11-23",
    weakSubjects: ["quimica", "fisica"],
    dailyHours: 5,
    latestScores: { linguagens: 680, humanas: 600, natureza: 590, matematica: 700, redacao: 860 },
    targetScore: 780,
  });

  it("produz um plano válido pelo mesmo schema usado para a IA", () => {
    expect(weeklyPlanDraft.safeParse(plan).success).toBe(true);
  });

  it("cobre a semana inteira de segunda a domingo", () => {
    const dates = new Set(plan.items.map((i) => i.date));
    expect(dates.size).toBe(7);
    expect([...dates].sort()[0]).toBe("2026-11-23");
  });

  it("prioriza as matérias fracas", () => {
    const count = (s: string) => plan.items.filter((i) => i.subject === s).length;
    expect(count("quimica")).toBeGreaterThan(count("filosofia"));
    expect(count("fisica")).toBeGreaterThan(count("sociologia"));
  });

  it("respeita as horas disponíveis por dia", () => {
    const monday = plan.items
      .filter((i) => i.date === "2026-11-23")
      .reduce((s, i) => s + i.minutes, 0);
    expect(monday).toBeLessThanOrEqual(5 * 60);
    expect(monday).toBeGreaterThanOrEqual(4 * 60);
  });

  it("não repete matéria no mesmo dia", () => {
    for (const date of new Set(plan.items.map((i) => i.date))) {
      const subjects = plan.items.filter((i) => i.date === date).map((i) => i.subject);
      expect(new Set(subjects).size).toBe(subjects.length);
    }
  });
});
