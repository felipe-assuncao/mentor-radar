import type { RiskConfig } from "./types";

/**
 * Pesos padrão (somam 100). Cada fator contribui com até `peso` pontos.
 * Ajuste aqui — ou passe outra config para `computeRisk` — sem tocar na lógica.
 */
export const DEFAULT_RISK_CONFIG: RiskConfig = {
  weights: {
    inactivity: 30,
    studyDrop: 20,
    mockTrend: 20,
    mood: 15,
    planCompletion: 10,
    meetingGap: 5,
  },
  thresholds: {
    medium: 30,
    high: 60,
  },
};

/** Parâmetros de cada fator, documentados no README. */
export const FACTOR_PARAMS = {
  inactivity: {
    /** Aluno recém-matriculado sem check-in não é penalizado nestes primeiros dias. */
    graceDays: 2,
    /** Dias sem check-in a partir dos quais o fator começa a pontuar. */
    startAfterDays: 1,
    /** Dias sem check-in para pontuação máxima. */
    maxAtDays: 7,
  },
  studyDrop: {
    /** Média diária mínima no mês para haver base de comparação (minutos). */
    minBaselineMinutes: 15,
    /** Queda (fração) a partir da qual começa a pontuar. */
    startAtDrop: 0.15,
    /** Queda (fração) que dá pontuação máxima. */
    maxAtDrop: 0.6,
  },
  mockTrend: {
    /** Quantos simulados recentes entram na regressão. */
    window: 4,
    /** Queda mínima (pontos) para considerar sinal. */
    minDrop: 20,
    /** Queda (pontos) que dá pontuação máxima. */
    maxAtDrop: 100,
  },
  mood: {
    windowDays: 7,
    minCheckins: 2,
    /** Humor médio a partir do qual não há risco. */
    okAt: 3.5,
    /** Humor médio com pontuação máxima. */
    maxAt: 1.5,
  },
  planCompletion: {
    okAt: 0.8,
    maxAt: 0.2,
  },
  meetingGap: {
    okUntilDays: 14,
    maxAtDays: 28,
  },
} as const;
