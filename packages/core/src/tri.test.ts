import { OBJECTIVE_AREAS, QUESTIONS_PER_AREA } from "@mentor-radar/shared";
import { describe, expect, it } from "vitest";
import { estimateTriScore, hitsForScore, normalQuantile } from "./tri";

describe("normalQuantile", () => {
  it("bate com valores conhecidos da normal padrão", () => {
    expect(normalQuantile(0.5)).toBeCloseTo(0, 8);
    expect(normalQuantile(0.975)).toBeCloseTo(1.959964, 5);
    expect(normalQuantile(0.01)).toBeCloseTo(-2.326348, 5);
  });
});

describe("estimateTriScore", () => {
  it("reproduz a calibração (valores conferidos com a implementação de referência)", () => {
    expect(estimateTriScore("matematica", 20).score).toBeCloseTo(632, -1);
    expect(estimateTriScore("linguagens", 45).score).toBeCloseTo(797, -1);
    expect(estimateTriScore("humanas", 30).score).toBeCloseTo(622, -1);
    expect(estimateTriScore("natureza", 15).score).toBeCloseTo(501, -1);
  });

  it("é crescente em todas as áreas e fica dentro da escala", () => {
    for (const area of OBJECTIVE_AREAS) {
      let previous = -1;
      for (let hits = 0; hits <= QUESTIONS_PER_AREA; hits++) {
        const { score, low, high } = estimateTriScore(area, hits);
        expect(score).toBeGreaterThan(previous);
        expect(low).toBeLessThanOrEqual(score);
        expect(high).toBeGreaterThanOrEqual(score);
        expect(low).toBeGreaterThanOrEqual(0);
        expect(high).toBeLessThanOrEqual(1000);
        previous = score;
      }
    }
  });

  it("dá nota máxima maior em Matemática, como no ENEM", () => {
    const max = (area: (typeof OBJECTIVE_AREAS)[number]) => estimateTriScore(area, 45).score;
    expect(max("matematica")).toBeGreaterThan(max("natureza"));
    expect(max("natureza")).toBeGreaterThan(max("linguagens"));
  });

  it("acertar no nível do chute (~9) não dá nota alta", () => {
    for (const area of OBJECTIVE_AREAS) expect(estimateTriScore(area, 9).score).toBeLessThan(480);
  });

  it("a faixa é mais larga perto do chute do que no meio da prova", () => {
    const width = (hits: number) => {
      const { low, high } = estimateTriScore("natureza", hits);
      return high - low;
    };
    expect(width(5)).toBeGreaterThan(width(30));
  });

  it("rejeita valores fora de 0 a 45", () => {
    expect(() => estimateTriScore("humanas", -1)).toThrow(RangeError);
    expect(() => estimateTriScore("humanas", 46)).toThrow(RangeError);
    expect(() => estimateTriScore("humanas", 2.5)).toThrow(RangeError);
  });
});

describe("hitsForScore", () => {
  it("é a inversa aproximada da estimativa", () => {
    for (const area of OBJECTIVE_AREAS) {
      for (const hits of [8, 20, 33, 45]) {
        expect(hitsForScore(area, estimateTriScore(area, hits).score)).toBe(hits);
      }
    }
  });
});
