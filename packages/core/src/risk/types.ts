import type { Area, RiskLevel } from "@mentor-radar/shared";

export interface RiskCheckin {
  date: string;
  /** Minutos estudados no dia (soma das matérias). */
  minutes: number;
  /** Humor de 1 a 5. */
  mood: number;
}

export interface RiskMockExam {
  date: string;
  scores: Record<Area, number>;
}

export interface RiskInput {
  /** Data de referência (AAAA-MM-DD). Injetada para o cálculo ser determinístico. */
  today: string;
  /** Data em que o aluno entrou na plataforma. */
  enrolledAt: string;
  checkins: readonly RiskCheckin[];
  mockExams: readonly RiskMockExam[];
  /** Fração (0–1) das tarefas do plano que já venceram e foram concluídas. `null` = sem plano. */
  planCompletion: number | null;
  lastMeetingDate: string | null;
}

export type RiskFactor =
  | "inactivity"
  | "studyDrop"
  | "mockTrend"
  | "mood"
  | "planCompletion"
  | "meetingGap";

export type RiskWeights = Record<RiskFactor, number>;

export interface RiskThresholds {
  /** Score a partir do qual o aluno fica amarelo. */
  medium: number;
  /** Score a partir do qual o aluno fica vermelho. */
  high: number;
}

export interface RiskConfig {
  weights: RiskWeights;
  thresholds: RiskThresholds;
}

/** Resultado de um fator: intensidade de 0 (nada) a 1 (máximo) e a explicação. */
export interface FactorSignal {
  ratio: number;
  message: string;
}

export interface RiskReason {
  factor: RiskFactor;
  /** Pontos que o fator somou ao score (0–100 no total). */
  points: number;
  message: string;
}

export interface RiskResult {
  score: number;
  level: RiskLevel;
  reasons: RiskReason[];
}
