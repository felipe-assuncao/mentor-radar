import { addDays } from "@mentor-radar/core";
import { schema } from "@mentor-radar/db";
import type { CheckinDTO, CheckinInput } from "@mentor-radar/shared";
import { and, desc, eq } from "drizzle-orm";
import { ValidationError } from "../errors";
import { getOwnStudent, resolveStudent } from "./access";
import type { ServiceContext } from "./context";
import { loadHistories } from "./history";

const { checkins, checkinSubjects } = schema;

/** Quantos dias para trás o aluno ainda pode registrar um check-in esquecido. */
export const LATE_CHECKIN_DAYS = 7;

export async function listCheckins(
  ctx: ServiceContext,
  studentId?: string,
  limit = 30,
): Promise<CheckinDTO[]> {
  const student = await resolveStudent(ctx, studentId);
  const history = (await loadHistories(ctx.db, [student.id], ctx.today)).get(student.id);
  return (history?.checkins ?? []).slice(0, limit);
}

/**
 * Cria ou atualiza o check-in do dia (idempotente por aluno + data).
 * Isso permite que o app mobile reenvie check-ins feitos offline sem duplicar.
 */
export async function upsertCheckin(ctx: ServiceContext, input: CheckinInput): Promise<CheckinDTO> {
  const student = await getOwnStudent(ctx);
  if (input.date > ctx.today) {
    throw new ValidationError("Não é possível registrar um dia que ainda não aconteceu", [
      { path: "date", message: "Data no futuro" },
    ]);
  }
  if (input.date < addDays(ctx.today, -LATE_CHECKIN_DAYS)) {
    throw new ValidationError(
      `Check-ins só podem ser registrados até ${LATE_CHECKIN_DAYS} dias depois`,
      [{ path: "date", message: "Data muito antiga" }],
    );
  }

  const id = await ctx.db.transaction(async (tx) => {
    const [row] = await tx
      .insert(checkins)
      .values({
        studentId: student.id,
        date: input.date,
        questionsDone: input.questionsDone,
        questionsCorrect: input.questionsCorrect,
        mood: input.mood,
        note: input.note || null,
      })
      .onConflictDoUpdate({
        target: [checkins.studentId, checkins.date],
        set: {
          questionsDone: input.questionsDone,
          questionsCorrect: input.questionsCorrect,
          mood: input.mood,
          note: input.note || null,
          updatedAt: new Date(),
        },
      })
      .returning({ id: checkins.id });
    if (!row) throw new Error("falha ao salvar check-in");

    await tx.delete(checkinSubjects).where(eq(checkinSubjects.checkinId, row.id));
    if (input.subjects.length) {
      await tx
        .insert(checkinSubjects)
        .values(input.subjects.map((s) => ({ checkinId: row.id, ...s })));
    }
    return row.id;
  });

  return {
    id,
    date: input.date,
    subjects: input.subjects,
    totalMinutes: input.subjects.reduce((sum, s) => sum + s.minutes, 0),
    questionsDone: input.questionsDone,
    questionsCorrect: input.questionsCorrect,
    mood: input.mood,
    note: input.note || null,
  };
}

export async function getTodayCheckin(ctx: ServiceContext): Promise<boolean> {
  const student = await getOwnStudent(ctx);
  const [row] = await ctx.db
    .select({ id: checkins.id })
    .from(checkins)
    .where(and(eq(checkins.studentId, student.id), eq(checkins.date, ctx.today)))
    .orderBy(desc(checkins.date))
    .limit(1);
  return Boolean(row);
}
