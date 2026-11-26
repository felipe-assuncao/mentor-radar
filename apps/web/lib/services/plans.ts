import { addDays, planCompletion, startOfWeek, type RulePlanInput } from "@mentor-radar/core";
import { schema } from "@mentor-radar/db";
import type { PlanItemDraft, Subject, WeeklyPlanDTO, WeeklyPlanDraft } from "@mentor-radar/shared";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "../errors";
import { canAccessStudent, requireRole, resolveStudent, type StudentRow } from "./access";
import type { ServiceContext } from "./context";
import { toExamDTO } from "./history";

const { weeklyPlans, planItems, students, mockExams } = schema;

type PlanRow = typeof weeklyPlans.$inferSelect;

async function toPlanDTO(ctx: ServiceContext, plan: PlanRow): Promise<WeeklyPlanDTO> {
  const items = await ctx.db
    .select()
    .from(planItems)
    .where(eq(planItems.planId, plan.id))
    .orderBy(asc(planItems.date), asc(planItems.position));
  const dtoItems = items.map((i) => ({
    id: i.id,
    date: i.date,
    subject: i.subject as Subject,
    title: i.title,
    minutes: i.minutes,
    done: i.done,
  }));
  return {
    id: plan.id,
    weekStart: plan.weekStart,
    status: plan.status,
    rationale: plan.rationale,
    generatedBy: plan.generatedBy,
    items: dtoItems,
    completion: planCompletion(dtoItems),
  };
}

/** Plano de uma semana. Alunos só enxergam planos aprovados pelo mentor. */
export async function getPlan(
  ctx: ServiceContext,
  studentId?: string,
  weekStart?: string,
): Promise<WeeklyPlanDTO | null> {
  const student = await resolveStudent(ctx, studentId);
  const week = weekStart ? startOfWeek(weekStart) : startOfWeek(ctx.today);
  const [plan] = await ctx.db
    .select()
    .from(weeklyPlans)
    .where(and(eq(weeklyPlans.studentId, student.id), eq(weeklyPlans.weekStart, week)))
    .limit(1);
  if (!plan) return null;
  if (ctx.actor.role === "student" && plan.status !== "approved") return null;
  return toPlanDTO(ctx, plan);
}

/** Semana atual e próxima — o que o mentor precisa ver na ficha do aluno. */
export async function getMentorPlans(ctx: ServiceContext, studentId: string) {
  requireRole(ctx, "mentor", "admin");
  const current = await getPlan(ctx, studentId, ctx.today);
  const next = await getPlan(ctx, studentId, addDays(startOfWeek(ctx.today), 7));
  return { current, next };
}

async function loadPlanForActor(
  ctx: ServiceContext,
  planId: string,
): Promise<{ plan: PlanRow; student: StudentRow }> {
  const [row] = await ctx.db
    .select({ plan: weeklyPlans, student: students })
    .from(weeklyPlans)
    .innerJoin(students, eq(weeklyPlans.studentId, students.id))
    .where(eq(weeklyPlans.id, planId))
    .limit(1);
  if (!row) throw new NotFoundError("Plano não encontrado");
  if (!canAccessStudent(ctx, row.student)) throw new ForbiddenError();
  return row;
}

export async function togglePlanItem(ctx: ServiceContext, itemId: string, done: boolean) {
  requireRole(ctx, "student");
  const [item] = await ctx.db
    .select({ id: planItems.id, planId: planItems.planId })
    .from(planItems)
    .where(eq(planItems.id, itemId))
    .limit(1);
  if (!item) throw new NotFoundError("Tarefa não encontrada");
  const { plan } = await loadPlanForActor(ctx, item.planId);
  if (plan.status !== "approved")
    throw new ForbiddenError("Este plano ainda não foi aprovado pelo mentor");
  await ctx.db
    .update(planItems)
    .set({ done, doneAt: done ? new Date() : null })
    .where(eq(planItems.id, itemId));
  return { id: itemId, done };
}

/** Dados que alimentam o gerador de plano (IA ou regras). */
export async function getPlanningInput(
  ctx: ServiceContext,
  student: StudentRow,
  weekStart: string,
): Promise<RulePlanInput> {
  const [latest] = await ctx.db
    .select()
    .from(mockExams)
    .where(eq(mockExams.studentId, student.id))
    .orderBy(desc(mockExams.date))
    .limit(1);
  return {
    weekStart,
    weakSubjects: student.weakSubjects as Subject[],
    dailyHours: student.dailyHours ?? 4,
    latestScores: latest ? toExamDTO(latest).scores : null,
    targetScore: student.targetScore,
  };
}

function validateItemsInWeek(items: PlanItemDraft[], weekStart: string) {
  const end = addDays(weekStart, 6);
  const outside = items.filter((i) => i.date < weekStart || i.date > end);
  if (outside.length) {
    throw new ValidationError("Todas as tarefas precisam estar dentro da semana do plano", [
      { path: "items", message: `${outside.length} tarefa(s) fora da semana` },
    ]);
  }
}

export type PlanGenerator = (
  input: RulePlanInput,
  student: StudentRow,
) => Promise<{ draft: WeeklyPlanDraft; source: "ai" | "demo" }>;

/** Gera (ou regera) o rascunho do plano de uma semana para o mentor revisar. */
export async function generatePlanDraft(
  ctx: ServiceContext,
  studentId: string,
  weekStartInput: string,
  generator: PlanGenerator,
): Promise<WeeklyPlanDTO> {
  requireRole(ctx, "mentor", "admin");
  const student = await resolveStudent(ctx, studentId);
  const weekStart = startOfWeek(weekStartInput);
  const [existing] = await ctx.db
    .select()
    .from(weeklyPlans)
    .where(and(eq(weeklyPlans.studentId, student.id), eq(weeklyPlans.weekStart, weekStart)))
    .limit(1);
  if (existing?.status === "approved")
    throw new ConflictError("O plano desta semana já foi aprovado");

  const { draft, source } = await generator(
    await getPlanningInput(ctx, student, weekStart),
    student,
  );
  validateItemsInWeek(draft.items, weekStart);

  const planId = await ctx.db.transaction(async (tx) => {
    const [plan] = existing
      ? await tx
          .update(weeklyPlans)
          .set({ rationale: draft.rationale, generatedBy: source, updatedAt: new Date() })
          .where(eq(weeklyPlans.id, existing.id))
          .returning({ id: weeklyPlans.id })
      : await tx
          .insert(weeklyPlans)
          .values({
            studentId: student.id,
            weekStart,
            status: "draft",
            generatedBy: source,
            rationale: draft.rationale,
          })
          .returning({ id: weeklyPlans.id });
    if (!plan) throw new Error("falha ao salvar plano");
    await tx.delete(planItems).where(eq(planItems.planId, plan.id));
    await tx
      .insert(planItems)
      .values(draft.items.map((item, position) => ({ planId: plan.id, ...item, position })));
    return plan.id;
  });

  const [saved] = await ctx.db.select().from(weeklyPlans).where(eq(weeklyPlans.id, planId));
  if (!saved) throw new Error("plano não encontrado após salvar");
  return toPlanDTO(ctx, saved);
}

/** Mentor ajusta as tarefas do rascunho antes de aprovar. */
export async function updatePlanItems(
  ctx: ServiceContext,
  planId: string,
  items: PlanItemDraft[],
): Promise<WeeklyPlanDTO> {
  requireRole(ctx, "mentor", "admin");
  const { plan } = await loadPlanForActor(ctx, planId);
  if (plan.status === "approved")
    throw new ConflictError("Planos aprovados não podem mais ser editados");
  validateItemsInWeek(items, plan.weekStart);
  await ctx.db.transaction(async (tx) => {
    await tx.delete(planItems).where(eq(planItems.planId, plan.id));
    await tx
      .insert(planItems)
      .values(items.map((item, position) => ({ planId: plan.id, ...item, position })));
    await tx
      .update(weeklyPlans)
      .set({ generatedBy: "mentor", updatedAt: new Date() })
      .where(eq(weeklyPlans.id, plan.id));
  });
  return toPlanDTO(ctx, { ...plan, generatedBy: "mentor" });
}

export async function removePlanItem(
  ctx: ServiceContext,
  planId: string,
  itemId: string,
): Promise<void> {
  requireRole(ctx, "mentor", "admin");
  const { plan } = await loadPlanForActor(ctx, planId);
  if (plan.status === "approved")
    throw new ConflictError("Planos aprovados não podem mais ser editados");
  await ctx.db.delete(planItems).where(and(eq(planItems.id, itemId), eq(planItems.planId, planId)));
}

export async function approvePlan(ctx: ServiceContext, planId: string): Promise<WeeklyPlanDTO> {
  requireRole(ctx, "mentor", "admin");
  const { plan } = await loadPlanForActor(ctx, planId);
  if (plan.status === "approved") throw new ConflictError("Este plano já foi aprovado");
  const [count] = await ctx.db
    .select({ id: planItems.id })
    .from(planItems)
    .where(eq(planItems.planId, planId))
    .limit(1);
  if (!count) throw new ValidationError("O plano precisa ter pelo menos uma tarefa");
  const [updated] = await ctx.db
    .update(weeklyPlans)
    .set({ status: "approved", approvedBy: ctx.actor.userId, approvedAt: new Date() })
    .where(eq(weeklyPlans.id, planId))
    .returning();
  return toPlanDTO(ctx, updated ?? plan);
}

/** Alunos (entre os informados) com rascunho de plano esperando aprovação. */
export async function studentsWithPendingPlans(
  ctx: ServiceContext,
  studentIds: string[],
): Promise<Set<string>> {
  if (!studentIds.length) return new Set();
  const rows = await ctx.db
    .select({ studentId: weeklyPlans.studentId })
    .from(weeklyPlans)
    .where(and(inArray(weeklyPlans.studentId, studentIds), eq(weeklyPlans.status, "draft")));
  return new Set(rows.map((r) => r.studentId));
}
