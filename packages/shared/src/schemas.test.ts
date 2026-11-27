import { describe, expect, it } from "vitest";
import { checkinInput, mockExamInput, onboardingInput } from "./schemas";

const validCheckin = {
  date: "2026-11-20",
  subjects: [
    { subject: "matematica", minutes: 90 },
    { subject: "biologia", minutes: 60 },
  ],
  questionsDone: 40,
  questionsCorrect: 31,
  mood: 4,
};

describe("checkinInput", () => {
  it("aceita um check-in válido", () => {
    expect(checkinInput.safeParse(validCheckin).success).toBe(true);
  });

  it("rejeita mais acertos do que questões", () => {
    const result = checkinInput.safeParse({ ...validCheckin, questionsCorrect: 41 });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["questionsCorrect"]);
  });

  it("rejeita matéria repetida", () => {
    const result = checkinInput.safeParse({
      ...validCheckin,
      subjects: [
        { subject: "matematica", minutes: 30 },
        { subject: "matematica", minutes: 30 },
      ],
    });
    expect(result.success).toBe(false);
  });

  it("rejeita humor fora da escala 1–5", () => {
    expect(checkinInput.safeParse({ ...validCheckin, mood: 6 }).success).toBe(false);
    expect(checkinInput.safeParse({ ...validCheckin, mood: 0 }).success).toBe(false);
  });

  it("rejeita data inválida", () => {
    expect(checkinInput.safeParse({ ...validCheckin, date: "2026-13-45" }).success).toBe(false);
    expect(checkinInput.safeParse({ ...validCheckin, date: "20/11/2026" }).success).toBe(false);
  });

  it("aceita valores vindos de formulário como string", () => {
    const result = checkinInput.safeParse({
      ...validCheckin,
      mood: "3",
      questionsDone: "10",
      questionsCorrect: "5",
    });
    expect(result.success).toBe(true);
  });
});

describe("mockExamInput", () => {
  it("limita as notas entre 0 e 1000", () => {
    const base = {
      date: "2026-11-01",
      name: "Simulado 1",
      linguagens: 600,
      humanas: 620,
      natureza: 580,
      matematica: 700,
    };
    expect(mockExamInput.safeParse({ ...base, redacao: 880 }).success).toBe(true);
    expect(mockExamInput.safeParse({ ...base, redacao: 1001 }).success).toBe(false);
  });

  it("sem `mode`, trata como nota TRI (compatível com versões antigas do app)", () => {
    const parsed = mockExamInput.parse({ ...base(), redacao: 880 });
    expect(parsed.mode).toBe("tri");
  });

  it("no modo por acertos aceita de 0 a 45 em cada área", () => {
    const hits = { linguagens: 30, humanas: 28, natureza: 20, matematica: 45 };
    const input = { date: "2026-11-01", name: "Simulado 1", mode: "hits", redacao: 880 };
    expect(mockExamInput.safeParse({ ...input, hits }).success).toBe(true);
    expect(mockExamInput.safeParse({ ...input, hits: { ...hits, matematica: 46 } }).success).toBe(
      false,
    );
    expect(mockExamInput.safeParse({ ...input, hits: { ...hits, natureza: -1 } }).success).toBe(
      false,
    );
  });
});

function base() {
  return {
    date: "2026-11-01",
    name: "Simulado 1",
    linguagens: 600,
    humanas: 620,
    natureza: 580,
    matematica: 700,
  };
}

describe("onboardingInput", () => {
  it("aplica valores padrão", () => {
    const parsed = onboardingInput.parse({
      targetCourse: "Medicina",
      targetUniversity: "UFRN",
      targetScore: 780,
      dailyHours: 6,
    });
    expect(parsed.reminderTime).toBe("20:00");
    expect(parsed.weakSubjects).toEqual([]);
  });
});
