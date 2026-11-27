/**
 * Estimativa da nota TRI do ENEM a partir do número de acertos.
 *
 * A nota oficial do ENEM vem da Teoria de Resposta ao Item (modelo logístico de 3 parâmetros):
 * cada questão tem discriminação (a), dificuldade (b) e chance de acerto no chute (c), e a nota
 * depende de QUAIS questões o aluno acertou, não só de quantas. Sem os parâmetros reais das
 * questões (que só quem aplica a prova tem), o melhor que dá para fazer com o total de acertos é:
 *
 *   1. Modelar uma prova de 45 questões com parâmetros típicos de cada área, calibrados para
 *      reproduzir as curvas públicas aproximadas de "nota média por número de acertos".
 *   2. Calcular a distribuição a posteriori da proficiência dado o total de acertos
 *      (recursão de Lord-Wingersky + priori normal, o "EAP por escore somado").
 *   3. Converter para a escala do ENEM (média 500, desvio 100) e devolver também a faixa
 *      provável (± 1 desvio-padrão a posteriori).
 *
 * É uma ESTIMATIVA para acompanhar a evolução. Quando o simulado já traz a nota TRI calculada
 * (com os parâmetros reais das questões), o aluno registra a nota direto e ela tem prioridade.
 */

import { type ObjectiveArea, QUESTIONS_PER_AREA } from "@mentor-radar/shared";

interface AreaModel {
  /** Discriminação (escala logística com D = 1,7). */
  a: number;
  /** Probabilidade de acerto no chute. */
  c: number;
  /** Dificuldades das 45 questões: quantis de uma normal com esta média e desvio. */
  bMean: number;
  bSd: number;
}

/**
 * Parâmetros calibrados (mínimos quadrados) para aproximar a nota média por número de acertos
 * observada nas edições recentes do ENEM. Erro médio da calibração: 3 a 8 pontos.
 * Matemática tem questões mais difíceis (b alto), por isso a nota máxima passa de 950.
 */
export const TRI_MODELS: Record<ObjectiveArea, AreaModel> = {
  linguagens: { a: 0.918, c: 0.201, bMean: 0.723, bSd: 0.679 },
  humanas: { a: 0.706, c: 0.186, bMean: 1.03, bSd: 0.432 },
  natureza: { a: 0.682, c: 0.152, bMean: 1.372, bSd: 0.563 },
  matematica: { a: 0.6, c: 0.134, bMean: 2.335, bSd: 1.02 },
};

export interface TriEstimate {
  /** Nota estimada na escala do ENEM. */
  score: number;
  /** Faixa provável (± 1 desvio-padrão a posteriori). */
  low: number;
  high: number;
}

const D = 1.7;
const THETA_MIN = -4;
const THETA_MAX = 6;
const THETA_STEP = 0.05;

/** Inversa da normal padrão (algoritmo de Acklam, erro relativo < 1,2e-9). */
export function normalQuantile(p: number): number {
  if (p <= 0 || p >= 1) throw new RangeError("p deve estar entre 0 e 1");
  const a = [
    -39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716,
    2.506628277459239,
  ];
  const b = [
    -54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972,
    -13.28068155288572,
  ];
  const c = [
    -0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734,
    4.374664141464968, 2.938163982698783,
  ];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const low = 0.02425;
  const poly = (k: number[], x: number) => k.reduce((acc, v) => acc * x + v, 0);
  if (p < low) {
    const q = Math.sqrt(-2 * Math.log(p));
    return poly(c, q) / (poly(d, q) * q + 1);
  }
  if (p > 1 - low) {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    return -poly(c, q) / (poly(d, q) * q + 1);
  }
  const q = p - 0.5;
  const r = q * q;
  return (poly(a, r) * q) / (poly(b, r) * r + 1);
}

function itemDifficulties(model: AreaModel): number[] {
  return Array.from(
    { length: QUESTIONS_PER_AREA },
    (_, i) => model.bMean + model.bSd * normalQuantile((i + 0.5) / QUESTIONS_PER_AREA),
  );
}

/** Tabela "acertos → nota estimada" de uma área (0 a 45 acertos). */
function buildTable(model: AreaModel): TriEstimate[] {
  const thetas: number[] = [];
  for (let t = THETA_MIN; t <= THETA_MAX + 1e-9; t += THETA_STEP) thetas.push(t);
  const difficulties = itemDifficulties(model);

  // Lord-Wingersky: likelihood[x][k] = P(acertar exatamente x questões | theta_k).
  let likelihood: number[][] = [thetas.map(() => 1)];
  for (const b of difficulties) {
    const p = thetas.map((t) => model.c + (1 - model.c) / (1 + Math.exp(-D * model.a * (t - b))));
    const next: number[][] = Array.from({ length: likelihood.length + 1 }, () =>
      thetas.map(() => 0),
    );
    likelihood.forEach((row, x) => {
      row.forEach((value, k) => {
        next[x]![k]! += value * (1 - p[k]!);
        next[x + 1]![k]! += value * p[k]!;
      });
    });
    likelihood = next;
  }

  const prior = thetas.map((t) => Math.exp(-(t * t) / 2));
  return likelihood.map((row) => {
    const posterior = row.map((value, k) => value * prior[k]!);
    const total = posterior.reduce((sum, v) => sum + v, 0);
    const mean = posterior.reduce((sum, v, k) => sum + v * thetas[k]!, 0) / total;
    const variance = posterior.reduce((sum, v, k) => sum + v * (thetas[k]! - mean) ** 2, 0) / total;
    const score = 500 + 100 * mean;
    const sd = 100 * Math.sqrt(variance);
    const clamp = (value: number) => Math.min(1000, Math.max(0, Math.round(value)));
    return { score: clamp(score), low: clamp(score - sd), high: clamp(score + sd) };
  });
}

const tables = new Map<ObjectiveArea, TriEstimate[]>();

/** Nota TRI estimada para `hits` acertos (de 0 a 45) numa área objetiva. */
export function estimateTriScore(area: ObjectiveArea, hits: number): TriEstimate {
  if (!Number.isInteger(hits) || hits < 0 || hits > QUESTIONS_PER_AREA) {
    throw new RangeError(`Acertos devem ser um inteiro de 0 a ${QUESTIONS_PER_AREA}`);
  }
  let table = tables.get(area);
  if (!table) {
    table = buildTable(TRI_MODELS[area]);
    tables.set(area, table);
  }
  return table[hits]!;
}

/** Quantidade de acertos cuja estimativa fica mais perto de uma nota (usado pelo seed). */
export function hitsForScore(area: ObjectiveArea, score: number): number {
  let best = 0;
  for (let hits = 1; hits <= QUESTIONS_PER_AREA; hits++) {
    const diff = Math.abs(estimateTriScore(area, hits).score - score);
    if (diff < Math.abs(estimateTriScore(area, best).score - score)) best = hits;
  }
  return best;
}
