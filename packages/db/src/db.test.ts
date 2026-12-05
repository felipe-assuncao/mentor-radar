import { count, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type DbHandle, withExplicitSslMode } from "./client";
import { checkins, mockExams, students, user, weeklyPlans } from "./schema";
import { DEMO_ACCOUNTS, seedDatabase } from "./seed";
import { createTestDb } from "./testing";

let handle: DbHandle;

beforeAll(async () => {
  handle = await createTestDb();
  await seedDatabase(handle.db, { password: "senha-de-teste", today: "2026-11-26" });
}, 60_000);

afterAll(async () => {
  await handle.close();
});

describe("seed", () => {
  it("cria 1 admin, 4 mentores e 60 alunos", async () => {
    const rows = await handle.db
      .select({ role: user.role, total: count() })
      .from(user)
      .groupBy(user.role);
    const byRole = Object.fromEntries(rows.map((r) => [r.role, r.total]));
    expect(byRole).toEqual({ admin: 1, mentor: 4, student: 60 });
  });

  it("cria as contas demo", async () => {
    for (const acc of Object.values(DEMO_ACCOUNTS)) {
      const [found] = await handle.db.select().from(user).where(eq(user.email, acc.email));
      expect(found?.name).toBe(acc.name);
    }
  });

  it("deixa 2 alunos novos sem mentor para a coordenação distribuir", async () => {
    const all = await handle.db.select({ mentorId: students.mentorId }).from(students);
    expect(all.filter((s) => s.mentorId === null)).toHaveLength(2);
  });

  it("gera histórico de check-ins, simulados e planos", async () => {
    const [c] = await handle.db.select({ total: count() }).from(checkins);
    const [e] = await handle.db.select({ total: count() }).from(mockExams);
    const [p] = await handle.db.select({ total: count() }).from(weeklyPlans);
    expect(c?.total).toBeGreaterThan(2500);
    expect(e?.total).toBeGreaterThan(300);
    expect(p?.total).toBeGreaterThan(100);
  });
});

describe("constraints do banco", () => {
  it("impede humor fora da escala", async () => {
    const [s] = await handle.db.select({ id: students.id }).from(students).limit(1);
    await expect(
      handle.db.insert(checkins).values({ studentId: s!.id, date: "2030-01-01", mood: 9 }),
    ).rejects.toThrow();
  });

  it("impede mais acertos do que questões", async () => {
    const [s] = await handle.db.select({ id: students.id }).from(students).limit(1);
    await expect(
      handle.db.insert(checkins).values({
        studentId: s!.id,
        date: "2030-01-02",
        mood: 3,
        questionsDone: 5,
        questionsCorrect: 6,
      }),
    ).rejects.toThrow();
  });

  it("impede dois check-ins no mesmo dia para o mesmo aluno", async () => {
    const [s] = await handle.db.select({ id: students.id }).from(students).limit(1);
    await handle.db.insert(checkins).values({ studentId: s!.id, date: "2030-01-03", mood: 3 });
    await expect(
      handle.db.insert(checkins).values({ studentId: s!.id, date: "2030-01-03", mood: 4 }),
    ).rejects.toThrow();
  });

  it("impede nota de simulado acima de 1000", async () => {
    const [s] = await handle.db.select({ id: students.id }).from(students).limit(1);
    await expect(
      handle.db.insert(mockExams).values({
        studentId: s!.id,
        date: "2030-01-01",
        name: "X",
        linguagens: 1200,
        humanas: 600,
        natureza: 600,
        matematica: 600,
        redacao: 600,
      }),
    ).rejects.toThrow();
  });

  it("exige os acertos de todas as áreas no modo por acertos, de 0 a 45", async () => {
    const [s] = await handle.db.select({ id: students.id }).from(students).limit(1);
    const base = {
      studentId: s!.id,
      date: "2030-01-01",
      name: "X",
      scoreMode: "hits" as const,
      linguagens: 600,
      humanas: 600,
      natureza: 600,
      matematica: 600,
      redacao: 600,
    };
    await expect(
      handle.db.insert(mockExams).values({ ...base, linguagensHits: 30 }),
    ).rejects.toThrow();
    await expect(
      handle.db.insert(mockExams).values({
        ...base,
        linguagensHits: 46,
        humanasHits: 30,
        naturezaHits: 30,
        matematicaHits: 30,
      }),
    ).rejects.toThrow();
  });

  it("mistura simulados por acertos e por nota TRI no seed", async () => {
    const rows = await handle.db
      .select({ mode: mockExams.scoreMode, total: count() })
      .from(mockExams)
      .groupBy(mockExams.scoreMode);
    const byMode = Object.fromEntries(rows.map((r) => [r.mode, r.total]));
    expect(byMode.hits).toBeGreaterThan(byMode.tri ?? 0);
    expect(byMode.tri).toBeGreaterThan(50);
  });
});

describe("withExplicitSslMode", () => {
  it("troca sslmode=require por verify-full e mantém os outros parâmetros", () => {
    expect(
      withExplicitSslMode("postgresql://u:p@host/db?sslmode=require&channel_binding=require"),
    ).toBe("postgresql://u:p@host/db?sslmode=verify-full&channel_binding=require");
  });

  it("não mexe em URLs sem sslmode ou já explícitas", () => {
    expect(withExplicitSslMode("postgres://u:p@localhost:5432/db")).toBe(
      "postgres://u:p@localhost:5432/db",
    );
    expect(withExplicitSslMode("postgres://h/db?a=1&sslmode=disable")).toBe(
      "postgres://h/db?a=1&sslmode=disable",
    );
  });
});
