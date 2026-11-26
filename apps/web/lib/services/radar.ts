import { daysBetween } from "@mentor-radar/core";
import { schema } from "@mentor-radar/db";
import type { RadarRow } from "@mentor-radar/shared";
import { eq } from "drizzle-orm";
import { requireRole, type StudentRow } from "./access";
import type { ServiceContext } from "./context";
import { loadHistories, riskFor, type StudentHistory } from "./history";
import { studentsWithPendingPlans } from "./plans";

const { students, user } = schema;

export interface StudentWithHistory {
  student: StudentRow;
  name: string;
  history: StudentHistory;
}

/** Alunos visíveis para o ator (carteira do mentor ou todos, para a coordenação) já com histórico. */
export async function loadPortfolio(
  ctx: ServiceContext,
  mentorId?: string,
): Promise<StudentWithHistory[]> {
  requireRole(ctx, "mentor", "admin");
  const filterMentor = ctx.actor.role === "mentor" ? ctx.actor.userId : mentorId;
  const query = ctx.db
    .select({ student: students, name: user.name })
    .from(students)
    .innerJoin(user, eq(students.userId, user.id));
  const rows = filterMentor ? await query.where(eq(students.mentorId, filterMentor)) : await query;
  const histories = await loadHistories(
    ctx.db,
    rows.map((r) => r.student.id),
    ctx.today,
  );
  return rows.map((r) => ({ ...r, history: histories.get(r.student.id) as StudentHistory }));
}

/**
 * Radar: todos os alunos da carteira com score de risco e motivo, do mais crítico para o mais tranquilo.
 * O score é calculado na hora a partir dos dados — nunca fica desatualizado.
 */
export async function getRadar(ctx: ServiceContext, mentorId?: string): Promise<RadarRow[]> {
  const portfolio = await loadPortfolio(ctx, mentorId);
  const pending = await studentsWithPendingPlans(
    ctx,
    portfolio.map((p) => p.student.id),
  );
  return portfolio
    .map(({ student, name, history }) => ({
      studentId: student.id,
      name,
      targetCourse: student.targetCourse,
      lastCheckin: history.checkins[0]?.date ?? null,
      lastMeeting: history.lastMeeting,
      latestAverage: history.exams.at(-1)?.average ?? null,
      risk: riskFor(student, history, ctx.today),
      pendingPlan: pending.has(student.id),
    }))
    .sort((a, b) => b.risk.score - a.risk.score || a.name.localeCompare(b.name, "pt-BR"));
}

export function daysSinceOrNull(date: string | null, today: string): number | null {
  return date ? daysBetween(date, today) : null;
}
