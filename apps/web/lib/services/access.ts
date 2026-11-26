import { schema } from "@mentor-radar/db";
import type { Role } from "@mentor-radar/shared";
import { eq } from "drizzle-orm";
import { ForbiddenError, NotFoundError } from "../errors";
import type { ServiceContext } from "./context";

export type StudentRow = typeof schema.students.$inferSelect;

/**
 * Regras de autorização, centralizadas:
 * - aluno: só os próprios dados
 * - mentor: só os alunos da sua carteira
 * - coordenação: tudo
 */
export function requireRole(ctx: ServiceContext, ...roles: Role[]): void {
  if (!roles.includes(ctx.actor.role)) throw new ForbiddenError();
}

export function canAccessStudent(
  ctx: ServiceContext,
  student: Pick<StudentRow, "userId" | "mentorId">,
): boolean {
  switch (ctx.actor.role) {
    case "admin":
      return true;
    case "mentor":
      return student.mentorId === ctx.actor.userId;
    case "student":
      return student.userId === ctx.actor.userId;
  }
}

/** Carrega um aluno garantindo que o ator pode vê-lo. */
export async function getAccessibleStudent(
  ctx: ServiceContext,
  studentId: string,
): Promise<StudentRow> {
  const [student] = await ctx.db
    .select()
    .from(schema.students)
    .where(eq(schema.students.id, studentId))
    .limit(1);
  if (!student) throw new NotFoundError("Aluno não encontrado");
  if (!canAccessStudent(ctx, student))
    throw new ForbiddenError("Este aluno não faz parte da sua carteira");
  return student;
}

/** Perfil de aluno do usuário logado (cria se ainda não existir). */
export async function getOwnStudent(ctx: ServiceContext): Promise<StudentRow> {
  requireRole(ctx, "student");
  const [existing] = await ctx.db
    .select()
    .from(schema.students)
    .where(eq(schema.students.userId, ctx.actor.userId))
    .limit(1);
  if (existing) return existing;
  const [created] = await ctx.db
    .insert(schema.students)
    .values({ userId: ctx.actor.userId, enrolledAt: ctx.today })
    .onConflictDoNothing()
    .returning();
  if (created) return created;
  const [again] = await ctx.db
    .select()
    .from(schema.students)
    .where(eq(schema.students.userId, ctx.actor.userId));
  if (!again) throw new NotFoundError("Perfil de aluno não encontrado");
  return again;
}

/** Aluno-alvo de uma operação: o próprio (se aluno) ou o informado (mentor/coordenação). */
export async function resolveStudent(ctx: ServiceContext, studentId?: string): Promise<StudentRow> {
  if (ctx.actor.role === "student") {
    const own = await getOwnStudent(ctx);
    if (studentId && studentId !== own.id) throw new ForbiddenError();
    return own;
  }
  if (!studentId) throw new NotFoundError("Informe o aluno");
  return getAccessibleStudent(ctx, studentId);
}
