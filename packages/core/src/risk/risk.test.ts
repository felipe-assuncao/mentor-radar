import type { Area } from "@mentor-radar/shared";
import { describe, expect, it } from "vitest";
import { addDays } from "../dates";
import { computeRisk, riskLevel } from "./compute";
import { DEFAULT_RISK_CONFIG } from "./config";
import {
  inactivityFactor,
  meetingGapFactor,
  mockTrendFactor,
  moodFactor,
  planCompletionFactor,
  studyDropFactor,
} from "./factors";
import type { RiskCheckin, RiskInput, RiskMockExam } from "./types";

const TODAY = "2026-11-26";

/** Check-ins diários de `fromDaysAgo` até `toDaysAgo` (inclusive). */
function dailyCheckins(
  fromDaysAgo: number,
  toDaysAgo: number,
  minutes = 180,
  mood = 4,
): RiskCheckin[] {
  const list: RiskCheckin[] = [];
  for (let d = fromDaysAgo; d >= toDaysAgo; d--)
    list.push({ date: addDays(TODAY, -d), minutes, mood });
  return list;
}

function exam(daysAgo: number, scores: Partial<Record<Area, number>> = {}): RiskMockExam {
  return {
    date: addDays(TODAY, -daysAgo),
    scores: {
      linguagens: 650,
      humanas: 650,
      natureza: 650,
      matematica: 650,
      redacao: 800,
      ...scores,
    },
  };
}

/** Aluno exemplar: estuda todo dia, humor bom, notas estáveis, plano em dia, encontro recente. */
function healthyStudent(overrides: Partial<RiskInput> = {}): RiskInput {
  return {
    today: TODAY,
    enrolledAt: addDays(TODAY, -120),
    checkins: dailyCheckins(60, 0),
    mockExams: [exam(30), exam(20), exam(10), exam(2)],
    planCompletion: 0.9,
    lastMeetingDate: addDays(TODAY, -5),
    ...overrides,
  };
}

describe("computeRisk — visão geral", () => {
  it("aluno saudável fica verde, com score 0 e sem motivos", () => {
    const result = computeRisk(healthyStudent());
    expect(result).toEqual({ score: 0, level: "low", reasons: [] });
  });

  it("aluno que sumiu, com humor ruim e notas caindo fica vermelho", () => {
    const result = computeRisk(
      healthyStudent({
        checkins: [...dailyCheckins(40, 9, 180, 2), ...dailyCheckins(8, 8, 30, 1)],
        mockExams: [
          exam(40),
          exam(25, { natureza: 610 }),
          exam(12, { natureza: 560 }),
          exam(3, { natureza: 520 }),
        ],
        planCompletion: 0.1,
        lastMeetingDate: addDays(TODAY, -30),
      }),
    );
    expect(result.level).toBe("high");
    expect(result.score).toBeGreaterThanOrEqual(60);
    expect(result.reasons.map((r) => r.factor)).toEqual(
      expect.arrayContaining([
        "inactivity",
        "studyDrop",
        "mockTrend",
        "planCompletion",
        "meetingGap",
      ]),
    );
  });

  it("ordena os motivos do mais grave para o menos grave", () => {
    const result = computeRisk(
      healthyStudent({ checkins: dailyCheckins(60, 6), lastMeetingDate: addDays(TODAY, -20) }),
    );
    const points = result.reasons.map((r) => r.points);
    expect(points).toEqual([...points].sort((a, b) => b - a));
  });

  it("score nunca passa de 100 e a soma dos pontos bate com o score", () => {
    const result = computeRisk({
      today: TODAY,
      enrolledAt: addDays(TODAY, -200),
      checkins: [...dailyCheckins(60, 30, 300, 1)],
      mockExams: [exam(30, { matematica: 800 }), exam(3, { matematica: 500 })],
      planCompletion: 0,
      lastMeetingDate: addDays(TODAY, -90),
    });
    expect(result.score).toBeLessThanOrEqual(100);
    const sum = result.reasons.reduce((acc, r) => acc + r.points, 0);
    expect(Math.abs(sum - result.score)).toBeLessThanOrEqual(1);
  });

  it("é determinístico: mesma entrada, mesma saída", () => {
    const input = healthyStudent({ checkins: dailyCheckins(30, 4, 120, 2) });
    expect(computeRisk(input)).toEqual(computeRisk(input));
  });

  it("não depende da ordem dos check-ins e simulados", () => {
    const input = healthyStudent({
      checkins: dailyCheckins(30, 3, 150, 2),
      mockExams: [exam(30), exam(20, { humanas: 600 }), exam(5, { humanas: 540 })],
    });
    const shuffled = {
      ...input,
      checkins: [...input.checkins].reverse(),
      mockExams: [...input.mockExams].reverse(),
    };
    expect(computeRisk(shuffled)).toEqual(computeRisk(input));
  });
});

describe("casos de borda", () => {
  it("aluno que acabou de entrar (sem histórico) não é penalizado", () => {
    const result = computeRisk({
      today: TODAY,
      enrolledAt: addDays(TODAY, -1),
      checkins: [],
      mockExams: [],
      planCompletion: null,
      lastMeetingDate: null,
    });
    expect(result.score).toBe(0);
    expect(result.level).toBe("low");
  });

  it("aluno que entrou há 10 dias e nunca fez check-in pontua por inatividade", () => {
    const result = computeRisk({
      today: TODAY,
      enrolledAt: addDays(TODAY, -10),
      checkins: [],
      mockExams: [],
      planCompletion: null,
      lastMeetingDate: null,
    });
    const reason = result.reasons.find((r) => r.factor === "inactivity");
    expect(reason?.points).toBe(30);
    expect(reason?.message).toContain("Nenhum check-in");
  });

  it("um único simulado não gera sinal de tendência", () => {
    expect(mockTrendFactor(healthyStudent({ mockExams: [exam(3, { natureza: 300 })] }))).toBeNull();
  });

  it("sem plano da semana o fator de plano é ignorado", () => {
    expect(planCompletionFactor(healthyStudent({ planCompletion: null }))).toBeNull();
  });

  it("check-ins com data no futuro não quebram o cálculo", () => {
    const result = computeRisk(
      healthyStudent({
        checkins: [...dailyCheckins(30, 0), { date: addDays(TODAY, 3), minutes: 100, mood: 5 }],
      }),
    );
    expect(result.level).toBe("low");
  });
});

describe("inactivityFactor", () => {
  it("check-in ontem não pontua", () => {
    expect(inactivityFactor(healthyStudent({ checkins: dailyCheckins(30, 1) }))).toBeNull();
  });

  it("cresce linearmente e satura em 7 dias", () => {
    const at = (days: number) =>
      inactivityFactor(healthyStudent({ checkins: dailyCheckins(40, days) }))?.ratio ?? 0;
    expect(at(2)).toBeCloseTo(1 / 6);
    expect(at(4)).toBeCloseTo(3 / 6);
    expect(at(7)).toBe(1);
    expect(at(15)).toBe(1);
  });

  it("explica em português, no singular e no plural", () => {
    expect(inactivityFactor(healthyStudent({ checkins: dailyCheckins(40, 5) }))?.message).toBe(
      "Sem check-in há 5 dias",
    );
  });
});

describe("studyDropFactor", () => {
  it("precisa de pelo menos 14 dias de histórico", () => {
    expect(studyDropFactor(healthyStudent({ checkins: dailyCheckins(10, 0, 30) }))).toBeNull();
  });

  it("ignora quedas pequenas (até 15%)", () => {
    const checkins = [...dailyCheckins(27, 7, 180), ...dailyCheckins(6, 0, 160)];
    expect(studyDropFactor(healthyStudent({ checkins }))).toBeNull();
  });

  it("queda forte pontua e mostra as médias", () => {
    const checkins = [...dailyCheckins(27, 7, 240), ...dailyCheckins(6, 0, 40)];
    const result = studyDropFactor(healthyStudent({ checkins }));
    expect(result?.ratio).toBe(1);
    expect(result?.message).toMatch(
      /Tempo de estudo caiu \d+% \(40min\/dia na semana vs\. .+\/dia no mês\)/,
    );
  });

  it("sem base mínima de estudo no mês não há comparação", () => {
    const checkins = dailyCheckins(27, 0, 5);
    expect(studyDropFactor(healthyStudent({ checkins }))).toBeNull();
  });
});

describe("mockTrendFactor", () => {
  it("identifica a área que mais caiu", () => {
    const result = mockTrendFactor(
      healthyStudent({
        mockExams: [
          exam(30, { natureza: 680, matematica: 700 }),
          exam(15, { natureza: 640, matematica: 690 }),
          exam(2, { natureza: 620, matematica: 680 }),
        ],
      }),
    );
    expect(result?.message).toBe("Natureza caiu 60 pontos nos últimos 3 simulados");
  });

  it("usa a mensagem de 2 simulados quando só há dois", () => {
    const result = mockTrendFactor(
      healthyStudent({ mockExams: [exam(20), exam(5, { humanas: 590 })] }),
    );
    expect(result?.message).toBe("Humanas caiu 60 pontos nos 2 últimos simulados");
  });

  it("variação abaixo de 20 pontos é ruído", () => {
    expect(
      mockTrendFactor(healthyStudent({ mockExams: [exam(20), exam(5, { humanas: 635 })] })),
    ).toBeNull();
  });

  it("notas subindo não geram risco", () => {
    expect(
      mockTrendFactor(
        healthyStudent({
          mockExams: [exam(20), exam(10, { natureza: 700 }), exam(1, { natureza: 750 })],
        }),
      ),
    ).toBeNull();
  });

  it("considera apenas os 4 simulados mais recentes", () => {
    const result = mockTrendFactor(
      healthyStudent({
        mockExams: [exam(80, { matematica: 900 }), exam(60), exam(40), exam(20), exam(5)],
      }),
    );
    expect(result).toBeNull();
  });

  it("satura em 100 pontos de queda", () => {
    const result = mockTrendFactor(
      healthyStudent({ mockExams: [exam(20, { redacao: 900 }), exam(2, { redacao: 600 })] }),
    );
    expect(result?.ratio).toBe(1);
  });
});

describe("moodFactor", () => {
  it("precisa de pelo menos 2 check-ins na semana", () => {
    expect(
      moodFactor(healthyStudent({ checkins: [{ date: TODAY, minutes: 60, mood: 1 }] })),
    ).toBeNull();
  });

  it("humor médio 1,5 ou menos dá pontuação máxima", () => {
    const result = moodFactor(healthyStudent({ checkins: dailyCheckins(6, 0, 120, 1) }));
    expect(result?.ratio).toBe(1);
    expect(result?.message).toBe("Humor médio 1,0 nos últimos 7 dias");
  });

  it("humor 3,5 ou mais não pontua", () => {
    expect(moodFactor(healthyStudent({ checkins: dailyCheckins(6, 0, 120, 4) }))).toBeNull();
  });

  it("ignora check-ins fora da janela de 7 dias", () => {
    const checkins = [...dailyCheckins(30, 7, 120, 1), ...dailyCheckins(6, 0, 120, 5)];
    expect(moodFactor(healthyStudent({ checkins }))).toBeNull();
  });
});

describe("planCompletionFactor", () => {
  it.each([
    [1, 0],
    [0.8, 0],
    [0.5, 0.5],
    [0.2, 1],
    [0, 1],
  ])("conclusão %s → intensidade %s", (completion, expected) => {
    expect(
      planCompletionFactor(healthyStudent({ planCompletion: completion }))?.ratio ?? 0,
    ).toBeCloseTo(expected);
  });
});

describe("meetingGapFactor", () => {
  it("até 14 dias sem encontro está ok", () => {
    expect(meetingGapFactor(healthyStudent({ lastMeetingDate: addDays(TODAY, -14) }))).toBeNull();
  });

  it("28 dias ou mais satura", () => {
    expect(meetingGapFactor(healthyStudent({ lastMeetingDate: addDays(TODAY, -28) }))?.ratio).toBe(
      1,
    );
  });

  it("aluno antigo sem nenhum encontro é sinalizado", () => {
    const result = meetingGapFactor(healthyStudent({ lastMeetingDate: null }));
    expect(result?.message).toContain("Ainda sem encontro");
  });
});

describe("configuração", () => {
  it("pesos customizados mudam a importância dos fatores", () => {
    const input = healthyStudent({ checkins: dailyCheckins(40, 7) });
    const onlyInactivity = computeRisk(input, {
      ...DEFAULT_RISK_CONFIG,
      weights: {
        inactivity: 1,
        studyDrop: 0,
        mockTrend: 0,
        mood: 0,
        planCompletion: 0,
        meetingGap: 0,
      },
    });
    expect(onlyInactivity.score).toBe(100);
    expect(onlyInactivity.reasons).toHaveLength(1);
  });

  it("normaliza pesos que não somam 100", () => {
    const input = healthyStudent({ checkins: dailyCheckins(40, 7) });
    const doubled = computeRisk(input, {
      ...DEFAULT_RISK_CONFIG,
      weights: Object.fromEntries(
        Object.entries(DEFAULT_RISK_CONFIG.weights).map(([k, v]) => [k, v * 2]),
      ) as typeof DEFAULT_RISK_CONFIG.weights,
    });
    expect(doubled.score).toBe(computeRisk(input).score);
  });

  it("recusa pesos todos zerados", () => {
    expect(() =>
      computeRisk(healthyStudent(), {
        ...DEFAULT_RISK_CONFIG,
        weights: {
          inactivity: 0,
          studyDrop: 0,
          mockTrend: 0,
          mood: 0,
          planCompletion: 0,
          meetingGap: 0,
        },
      }),
    ).toThrow();
  });

  it("riskLevel respeita os limites", () => {
    expect(riskLevel(29)).toBe("low");
    expect(riskLevel(30)).toBe("medium");
    expect(riskLevel(59)).toBe("medium");
    expect(riskLevel(60)).toBe("high");
  });
});
