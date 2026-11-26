import { buildHeatmap, computeStreak, windowStats } from "@mentor-radar/core";
import { schema } from "@mentor-radar/db";
import type {
  EvolutionDTO,
  MeResponse,
  OnboardingInput,
  StudentProfile,
  Subject,
} from "@mentor-radar/shared";
import { eq } from "drizzle-orm";
import { getOwnStudent, resolveStudent, type StudentRow } from "./access";
import type { ServiceContext } from "./context";
import { loadHistories, riskFor, type StudentHistory } from "./history";

const { students, user } = schema;

export async function toStudentProfile(
  ctx: ServiceContext,
  student: StudentRow,
): Promise<StudentProfile> {
  const [owner] = await ctx.db
    .select({ name: user.name })
    .from(user)
    .where(eq(user.id, student.userId));
  const mentor = student.mentorId
    ? ((
        await ctx.db
          .select({ id: user.id, name: user.name })
          .from(user)
          .where(eq(user.id, student.mentorId))
      )[0] ?? null)
    : null;
  return {
    id: student.id,
    name: owner?.name ?? "Aluno",
    targetCourse: student.targetCourse,
    targetUniversity: student.targetUniversity,
    targetScore: student.targetScore,
    dailyHours: student.dailyHours,
    weakSubjects: student.weakSubjects as Subject[],
    reminderTime: student.reminderTime,
    onboarded: student.onboardedAt !== null,
    mentor,
  };
}

export async function getMe(ctx: ServiceContext): Promise<MeResponse> {
  const student =
    ctx.actor.role === "student" ? await toStudentProfile(ctx, await getOwnStudent(ctx)) : null;
  return {
    user: {
      id: ctx.actor.userId,
      name: ctx.actor.name,
      email: ctx.actor.email,
      role: ctx.actor.role,
    },
    student,
  };
}

export async function getStudentProfile(
  ctx: ServiceContext,
  studentId?: string,
): Promise<StudentProfile> {
  return toStudentProfile(ctx, await resolveStudent(ctx, studentId));
}

export async function completeOnboarding(
  ctx: ServiceContext,
  input: OnboardingInput,
): Promise<StudentProfile> {
  const student = await getOwnStudent(ctx);
  const [updated] = await ctx.db
    .update(students)
    .set({
      targetCourse: input.targetCourse,
      targetUniversity: input.targetUniversity,
      targetScore: input.targetScore,
      dailyHours: input.dailyHours,
      weakSubjects: input.weakSubjects,
      reminderTime: input.reminderTime,
      onboardedAt: student.onboardedAt ?? new Date(),
    })
    .where(eq(students.id, student.id))
    .returning();
  return toStudentProfile(ctx, updated ?? student);
}

export function buildEvolution(
  student: StudentRow,
  history: StudentHistory,
  today: string,
): EvolutionDTO {
  const latest = history.exams.at(-1) ?? null;
  const stats = windowStats(
    history.checkins.map((c) => ({
      date: c.date,
      minutes: c.totalMinutes,
      questionsDone: c.questionsDone,
      questionsCorrect: c.questionsCorrect,
      mood: c.mood,
    })),
    today,
  );
  return {
    streak: computeStreak(
      history.checkins.map((c) => c.date),
      today,
    ),
    heatmap: buildHeatmap(
      history.checkins.map((c) => ({ date: c.date, minutes: c.totalMinutes })),
      today,
      91,
    ),
    scoresOverTime: history.exams.map((e) => ({
      date: e.date,
      name: e.name,
      average: e.average,
      ...e.scores,
    })),
    latestAverage: latest?.average ?? null,
    targetScore: student.targetScore,
    gapToTarget: latest && student.targetScore ? student.targetScore - latest.average : null,
    last7: {
      minutes: stats.minutes,
      questions: stats.questions,
      accuracy: stats.accuracy,
      mood: stats.mood,
    },
    risk: riskFor(student, history, today),
  };
}

export async function getEvolution(ctx: ServiceContext, studentId?: string): Promise<EvolutionDTO> {
  const student = await resolveStudent(ctx, studentId);
  const history = (await loadHistories(ctx.db, [student.id], ctx.today)).get(student.id);
  if (!history) throw new Error("histórico não carregado");
  return buildEvolution(student, history, ctx.today);
}
