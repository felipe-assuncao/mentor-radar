import type { RiskLevel } from "@mentor-radar/shared";
import { DEFAULT_RISK_CONFIG } from "./config";
import {
  inactivityFactor,
  meetingGapFactor,
  mockTrendFactor,
  moodFactor,
  planCompletionFactor,
  studyDropFactor,
} from "./factors";
import type {
  FactorSignal,
  RiskConfig,
  RiskFactor,
  RiskInput,
  RiskReason,
  RiskResult,
} from "./types";

const FACTORS: Record<RiskFactor, (input: RiskInput) => FactorSignal | null> = {
  inactivity: inactivityFactor,
  studyDrop: studyDropFactor,
  mockTrend: mockTrendFactor,
  mood: moodFactor,
  planCompletion: planCompletionFactor,
  meetingGap: meetingGapFactor,
};

export function riskLevel(score: number, thresholds = DEFAULT_RISK_CONFIG.thresholds): RiskLevel {
  if (score >= thresholds.high) return "high";
  if (score >= thresholds.medium) return "medium";
  return "low";
}

/**
 * Calcula o score de risco de desistência (0–100) de forma determinística.
 *
 * Cada fator devolve uma intensidade 0–1; o score é a soma ponderada,
 * normalizada para 0–100 mesmo que os pesos customizados não somem 100.
 * A IA nunca participa deste cálculo — ela só recebe o resultado como contexto.
 */
export function computeRisk(
  input: RiskInput,
  config: RiskConfig = DEFAULT_RISK_CONFIG,
): RiskResult {
  const totalWeight = Object.values(config.weights).reduce((sum, w) => sum + Math.max(0, w), 0);
  if (totalWeight <= 0) throw new Error("A soma dos pesos de risco precisa ser maior que zero");

  const reasons: RiskReason[] = [];
  let raw = 0;

  for (const [factor, evaluate] of Object.entries(FACTORS) as [
    RiskFactor,
    (i: RiskInput) => FactorSignal | null,
  ][]) {
    const weight = Math.max(0, config.weights[factor]);
    if (weight === 0) continue;
    const result = evaluate(input);
    if (!result) continue;
    const points = (result.ratio * weight * 100) / totalWeight;
    raw += points;
    reasons.push({ factor, points: Math.round(points * 10) / 10, message: result.message });
  }

  const score = Math.min(100, Math.round(raw));
  reasons.sort((a, b) => b.points - a.points);
  return { score, level: riskLevel(score, config.thresholds), reasons };
}
