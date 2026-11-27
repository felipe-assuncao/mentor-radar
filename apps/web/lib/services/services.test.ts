import { generateRulePlan } from "@mentor-radar/core";
import type { DbHandle } from "@mentor-radar/db";
import { schema } from "@mentor-radar/db";
import { seedDatabase } from "@mentor-radar/db/seed";
import { createTestDb } from "@mentor-radar/db/testing";
import type { Role } from "@mentor-radar/shared";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ConflictError, ForbiddenError, ValidationError } from "../errors";
import { getAdminOverview, reassignStudent } from "./admin";
import { upsertCheckin } from "./checkins";
import { createExam, listExams } from "./exams";
import type { ServiceContext } from "./context";
import { createMeeting, listMeetings } from "./meetings";
import {
  approvePlan,
  generatePlanDraft,
  getPlan,
  togglePlanItem,
  type PlanGenerator,
} from "./plans";
import { getRadar } from "./radar";
import { getEvolution } from "./students";

const TODAY = "2026-11-26";
let handle: DbHandle;

function ctxFor(userId: string, role: Role, today = TODAY): ServiceContext {
  return { db: handle.db, actor: { userId, role, name: userId, email: `${userId}@teste` }, today };
}

const admin = () => ctxFor("seed-admin", "admin");
const mentor1 = () => ctxFor("seed-mentor-1", "mentor");
const mentor2 = () => ctxFor("seed-mentor-2", "mentor");
const demoStudent = () => ctxFor("seed-student-01", "student");
const otherStudent = () => ctxFor("seed-student-02", "student");

const ruleGenerator: PlanGenerator = async (input) => ({
  draft: generateRulePlan(input),
  source: "demo",
});

async function studentIdOf(userId: string): Promise<string> {
  const [row] = await handle.db
    .select({ id: schema.students.id })
    .from(schema.students)
    .where(eq(schema.students.userId, userId));
  if (!row) throw new Error(`aluno ${userId} não encontrado`);
  return row.id;
}

async function studentOfMentor(mentorId: string): Promise<string> {
  const [row] = await handle.db
    .select({ id: schema.students.id })
    .from(schema.students)
    .where(eq(schema.students.mentorId, mentorId));
  if (!row) throw new Error("sem alunos");
  return row.id;
}

beforeAll(async () => {
  handle = await createTestDb();
  await seedDatabase(handle.db, { password: "senha-de-teste", today: TODAY });
});

afterAll(async () => {
  await handle.close();
});

describe("autorização — aluno", () => {
  it("vê a própria evolução", async () => {
    const evolution = await getEvolution(demoStudent());
    expect(evolution.scoresOverTime.length).toBeGreaterThan(3);
    expect(evolution.heatmap).toHaveLength(91);
  });

  it("não vê a evolução de outro aluno", async () => {
    const other = await studentIdOf("seed-student-02");
    await expect(getEvolution(demoStudent(), other)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("não acessa o radar", async () => {
    await expect(getRadar(demoStudent())).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("não acessa o painel da coordenação", async () => {
    await expect(getAdminOverview(demoStudent())).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("autorização — mentor", () => {
  it("vê a ficha de alunos da própria carteira", async () => {
    const own = await studentOfMentor("seed-mentor-1");
    await expect(getEvolution(mentor1(), own)).resolves.toBeDefined();
  });

  it("não vê alunos de outro mentor", async () => {
    const foreign = await studentOfMentor("seed-mentor-2");
    await expect(getEvolution(mentor1(), foreign)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(listMeetings(mentor1(), foreign)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("não registra encontro para aluno de outro mentor", async () => {
    const foreign = await studentOfMentor("seed-mentor-2");
    await expect(
      createMeeting(mentor1(), {
        studentId: foreign,
        notes: "Tentativa de acesso indevido",
        tasks: [],
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("não redistribui alunos", async () => {
    const own = await studentOfMentor("seed-mentor-1");
    await expect(reassignStudent(mentor1(), own, "seed-mentor-2")).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });
});

describe("radar", () => {
  it("mentor vê só a própria carteira, do maior para o menor risco", async () => {
    const radar = await getRadar(mentor1());
    expect(radar).toHaveLength(15);
    const scores = radar.map((r) => r.risk.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });

  it("os alunos 'esfriando' do seed aparecem em vermelho, com motivo", async () => {
    const radar = await getRadar(mentor1());
    const red = radar.filter((r) => r.risk.level === "high");
    expect(red.length).toBeGreaterThanOrEqual(2);
    expect(red[0]?.risk.reasons[0]?.message).toBeTruthy();
  });

  it("a aluna demo (em evolução) não está em risco", async () => {
    const radar = await getRadar(mentor1());
    const demo = radar.find((r) => r.name === "Ana Beatriz Lima");
    expect(demo?.risk.level).toBe("low");
  });

  it("coordenação vê todos os alunos", async () => {
    expect(await getRadar(admin())).toHaveLength(60);
  });

  it("o seed gera alunos nos três níveis, em proporções plausíveis", async () => {
    const radar = await getRadar(admin());
    const count = (level: string) => radar.filter((r) => r.risk.level === level).length;
    expect(count("high")).toBeGreaterThanOrEqual(8);
    expect(count("medium")).toBeGreaterThanOrEqual(6);
    expect(count("low")).toBeGreaterThanOrEqual(25);
  });
});

describe("check-in", () => {
  it("é idempotente por data (reenvio do app offline não duplica)", async () => {
    const ctx = otherStudent();
    const base = {
      date: "2026-11-25",
      subjects: [{ subject: "biologia" as const, minutes: 60 }],
      questionsDone: 10,
      questionsCorrect: 7,
      mood: 3,
    };
    await upsertCheckin(ctx, base);
    await upsertCheckin(ctx, {
      ...base,
      mood: 5,
      subjects: [{ subject: "quimica" as const, minutes: 90 }],
    });
    const studentId = await studentIdOf("seed-student-02");
    const rows = await handle.db
      .select()
      .from(schema.checkins)
      .where(and(eq(schema.checkins.studentId, studentId), eq(schema.checkins.date, "2026-11-25")));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.mood).toBe(5);
    const subjects = await handle.db
      .select()
      .from(schema.checkinSubjects)
      .where(eq(schema.checkinSubjects.checkinId, rows[0]!.id));
    expect(subjects.map((s) => s.subject)).toEqual(["quimica"]);
  });

  it("recusa datas no futuro e muito antigas", async () => {
    const base = { subjects: [], questionsDone: 0, questionsCorrect: 0, mood: 3 };
    await expect(
      upsertCheckin(demoStudent(), { ...base, date: "2026-11-27" }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      upsertCheckin(demoStudent(), { ...base, date: "2026-11-01" }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("mentor não faz check-in", async () => {
    await expect(
      upsertCheckin(mentor1(), {
        date: TODAY,
        subjects: [],
        questionsDone: 0,
        questionsCorrect: 0,
        mood: 3,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("simulados", () => {
  it("no modo por acertos guarda os acertos e a nota TRI estimada de cada área", async () => {
    const exam = await createExam(otherStudent(), {
      mode: "hits",
      date: "2026-11-24",
      name: "Simulado por acertos",
      hits: { linguagens: 30, humanas: 30, natureza: 20, matematica: 20 },
      redacao: 800,
    });
    expect(exam.mode).toBe("hits");
    expect(exam.hits).toEqual({ linguagens: 30, humanas: 30, natureza: 20, matematica: 20 });
    expect(exam.scores.linguagens).toBeCloseTo(591, -1);
    expect(exam.scores.matematica).toBeCloseTo(632, -1);
    expect(exam.scores.redacao).toBe(800);

    const listed = await listExams(otherStudent());
    expect(listed.find((e) => e.id === exam.id)?.hits?.natureza).toBe(20);
  });

  it("no modo nota TRI guarda as notas digitadas e não tem acertos", async () => {
    const exam = await createExam(otherStudent(), {
      mode: "tri",
      date: "2026-11-24",
      name: "Simulado com TRI",
      linguagens: 640,
      humanas: 655,
      natureza: 610,
      matematica: 720,
      redacao: 860,
    });
    expect(exam.mode).toBe("tri");
    expect(exam.hits).toBeNull();
    expect(exam.scores.matematica).toBe(720);
  });
});

describe("plano semanal", () => {
  it("aluno marca tarefa do próprio plano aprovado; outro aluno não", async () => {
    const plan = await getPlan(demoStudent());
    const item = plan?.items[0];
    expect(item).toBeDefined();
    await expect(togglePlanItem(demoStudent(), item!.id, true)).resolves.toEqual({
      id: item!.id,
      done: true,
    });
    await expect(togglePlanItem(otherStudent(), item!.id, false)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });

  it("fluxo completo: mentor gera rascunho → aluno não vê → mentor aprova → aluno vê", async () => {
    const studentId = await studentIdOf("seed-student-01");
    const week = "2026-12-07";
    const draft = await generatePlanDraft(mentor1(), studentId, week, ruleGenerator);
    expect(draft.status).toBe("draft");
    expect(draft.items.length).toBeGreaterThan(5);
    expect(await getPlan(demoStudent(), undefined, week)).toBeNull();

    await approvePlan(mentor1(), draft.id);
    const visible = await getPlan(demoStudent(), undefined, week);
    expect(visible?.status).toBe("approved");

    await expect(
      generatePlanDraft(mentor1(), studentId, week, ruleGenerator),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("mentor não aprova plano de aluno de outro mentor", async () => {
    const foreign = await studentOfMentor("seed-mentor-2");
    const draft = await generatePlanDraft(mentor2(), foreign, "2026-12-14", ruleGenerator);
    await expect(approvePlan(mentor1(), draft.id)).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("encontros e coordenação", () => {
  it("registrar encontro zera o fator 'tempo sem encontro'", async () => {
    const radarBefore = await getRadar(mentor1());
    const target = radarBefore.find((r) => r.risk.reasons.some((x) => x.factor === "meetingGap"));
    expect(target).toBeDefined();
    await createMeeting(mentor1(), {
      studentId: target!.studentId,
      notes: "Conversamos sobre a rotina. Combinamos: refazer as questões erradas de Química.",
      tasks: [{ title: "Refazer questões de Química", owner: "student" }],
    });
    const after = (await getRadar(mentor1())).find((r) => r.studentId === target!.studentId);
    expect(after?.risk.reasons.some((x) => x.factor === "meetingGap")).toBe(false);
    expect(after!.risk.score).toBeLessThan(target!.risk.score);
  });

  it("painel da coordenação consolida a operação", async () => {
    const overview = await getAdminOverview(admin());
    expect(overview.activeStudents).toBe(60);
    expect(overview.unassignedStudents).toBe(2);
    expect(overview.mentors).toHaveLength(4);
    expect(Object.values(overview.riskDistribution).reduce((a, b) => a + b, 0)).toBe(60);
    expect(overview.areaEvolution.length).toBeGreaterThan(0);
  });

  it("coordenação redistribui aluno e o novo mentor passa a vê-lo", async () => {
    const studentId = await studentOfMentor("seed-mentor-2");
    await reassignStudent(admin(), studentId, "seed-mentor-1");
    await expect(getEvolution(mentor1(), studentId)).resolves.toBeDefined();
    await expect(getEvolution(mentor2(), studentId)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("não aceita mentor inválido", async () => {
    const studentId = await studentOfMentor("seed-mentor-1");
    await expect(reassignStudent(admin(), studentId, "seed-student-03")).rejects.toBeInstanceOf(
      ValidationError,
    );
  });
});
