import type { DbHandle } from "@mentor-radar/db";
import { schema } from "@mentor-radar/db";
import { seedDatabase } from "@mentor-radar/db/seed";
import { createTestDb } from "@mentor-radar/db/testing";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ForbiddenError } from "../errors";
import { SlidingWindowRateLimiter } from "../rate-limit";
import type { ServiceContext } from "../services/context";
import { briefingToMarkdown, parseBriefingMarkdown } from "./briefing-format";
import { buildStudentContext } from "./context";
import { demoActionItems, demoBriefing } from "./demo";
import { createBriefingStream, extractActionItems } from "./service";

const TODAY = "2026-11-26";
let handle: DbHandle;
let demoStudentId: string;

const mentorCtx = (): ServiceContext => ({
  db: handle.db,
  actor: { userId: "seed-mentor-1", role: "mentor", name: "Mentor", email: "m@teste" },
  today: TODAY,
});

async function readAll(stream: ReadableStream<Uint8Array>): Promise<string> {
  return new Response(stream).text();
}

beforeAll(async () => {
  handle = await createTestDb();
  await seedDatabase(handle.db, { password: "senha-de-teste", today: TODAY });
  const [row] = await handle.db
    .select()
    .from(schema.students)
    .where(eq(schema.students.userId, "seed-student-01"));
  demoStudentId = row!.id;
});

afterAll(async () => {
  await handle.close();
});

describe("formato do briefing", () => {
  it("parse aceita a saída do modelo com variações de títulos e listas", () => {
    const md = `## Resumo
Ana estudou 10 dos últimos 14 dias.

## Evolucao
Média subiu 30 pontos.

### Alertas
* Humor médio 2,1 nos últimos 7 dias

## Perguntas sugeridas
1) Como está o sono?
2) O que travou em Química?
3) O plano está realista?

## Ações recomendadas
- Reduzir a meta diária por uma semana
- Revisar erros de Química
- Agendar próximo encontro`;
    const parsed = parseBriefingMarkdown(md);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.briefing.questions).toHaveLength(3);
      expect(parsed.briefing.alerts).toEqual(["Humor médio 2,1 nos últimos 7 dias"]);
    }
  });

  it("parse rejeita briefing incompleto", () => {
    expect(parseBriefingMarkdown("## Resumo\nSó isso.").ok).toBe(false);
  });

  it("ida e volta: objeto → markdown → objeto", () => {
    const briefing = {
      summary: "Resumo do período com dados.",
      evolution: "Evolução estável.",
      alerts: [],
      questions: ["Pergunta um?", "Pergunta dois?", "Pergunta três?"],
      actions: ["Ação número um", "Ação número dois", "Ação número três"],
    };
    const parsed = parseBriefingMarkdown(briefingToMarkdown(briefing));
    expect(parsed).toEqual({ ok: true, briefing });
  });
});

describe("modo demo", () => {
  it("briefing demo usa os dados reais do aluno e passa na validação", async () => {
    const context = await buildStudentContext(mentorCtx(), demoStudentId);
    const briefing = demoBriefing(context);
    expect(briefing.summary).toContain("Ana");
    expect(parseBriefingMarkdown(briefingToMarkdown(briefing)).ok).toBe(true);
  });

  it("contexto enviado à IA não inclui e-mail do aluno", async () => {
    const context = await buildStudentContext(mentorCtx(), demoStudentId);
    expect(context.text).not.toMatch(/@/);
    expect(context.text).toContain("RISCO");
  });

  it("extrai tarefas das anotações", () => {
    const { tasks } = demoActionItems(
      "Conversamos sobre o simulado. Combinamos: refazer as questões erradas de Química até amanhã; enviar a redação nova na sexta. Eu vou mandar uma lista de exercícios de Física.",
    );
    expect(tasks.map((t) => t.title)).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^Refazer as questões erradas/),
        expect.stringMatching(/^Enviar a redação/),
      ]),
    );
    expect(tasks.find((t) => /lista de exercícios/.test(t.title))?.owner).toBe("mentor");
    expect(tasks.find((t) => /^Refazer/.test(t.title))?.dueInDays).toBe(1);
  });
});

describe("briefing em streaming com cache", () => {
  it("primeira chamada gera (demo); segunda vem do cache com o mesmo conteúdo", async () => {
    const first = await createBriefingStream(mentorCtx(), demoStudentId);
    expect(first.source).toBe("demo");
    const text1 = await readAll(first.stream);
    expect(text1).toContain("## Perguntas sugeridas");

    const second = await createBriefingStream(mentorCtx(), demoStudentId);
    expect(second.source).toBe("cache");
    expect(await readAll(second.stream)).toBe(text1);
  });

  it("force ignora o cache", async () => {
    const forced = await createBriefingStream(mentorCtx(), demoStudentId, { force: true });
    expect(forced.source).toBe("demo");
    await readAll(forced.stream);
  });

  it("aluno não pode gerar briefing", async () => {
    const studentCtx: ServiceContext = {
      ...mentorCtx(),
      actor: { userId: "seed-student-01", role: "student", name: "Ana", email: "a@teste" },
    };
    await expect(createBriefingStream(studentCtx, demoStudentId)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    await expect(
      extractActionItems(studentCtx, "Combinamos: fazer 20 questões"),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("rate limit", () => {
  it("bloqueia depois do limite e libera depois da janela", () => {
    let now = 0;
    const limiter = new SlidingWindowRateLimiter(2, 1000, () => now);
    limiter.consume("u");
    limiter.consume("u");
    expect(() => limiter.consume("u")).toThrow(/Muitas solicitações/);
    expect(() => limiter.consume("outro")).not.toThrow();
    now = 1001;
    expect(() => limiter.consume("u")).not.toThrow();
  });
});
