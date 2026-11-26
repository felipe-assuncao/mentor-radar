import { addDays, daysBetween } from "@mentor-radar/core";
import { schema } from "@mentor-radar/db";
import {
  AREAS,
  type AdminOverview,
  type Area,
  type MentorLoadRow,
  type RiskLevel,
} from "@mentor-radar/shared";
import { and, count, eq, gte } from "drizzle-orm";
import { NotFoundError, ValidationError } from "../errors";
import { requireRole } from "./access";
import type { ServiceContext } from "./context";
import { riskFor } from "./history";
import { loadPortfolio } from "./radar";

const { students, user, meetings } = schema;

export async function listMentors(ctx: ServiceContext) {
  requireRole(ctx, "admin");
  return ctx.db
    .select({ id: user.id, name: user.name, email: user.email })
    .from(user)
    .where(eq(user.role, "mentor"))
    .orderBy(user.name);
}

export async function getAdminOverview(ctx: ServiceContext): Promise<AdminOverview> {
  requireRole(ctx, "admin");
  const portfolio = await loadPortfolio(ctx);
  const mentors = await listMentors(ctx);
  const meetingCounts = await ctx.db
    .select({ mentorId: meetings.mentorId, total: count() })
    .from(meetings)
    .where(gte(meetings.date, addDays(ctx.today, -29)))
    .groupBy(meetings.mentorId);

  const distribution: Record<RiskLevel, number> = { low: 0, medium: 0, high: 0 };
  const byMentor = new Map<string, { scores: number[]; high: number }>();
  const withoutMeeting14: AdminOverview["withoutMeeting14"] = [];
  const mentorName = new Map(mentors.map((m) => [m.id, m.name]));
  const monthly = new Map<string, { sums: Record<Area, number>; n: number }>();

  for (const { student, name, history } of portfolio) {
    const risk = riskFor(student, history, ctx.today);
    distribution[risk.level] += 1;
    if (student.mentorId) {
      const entry = byMentor.get(student.mentorId) ?? { scores: [], high: 0 };
      entry.scores.push(risk.score);
      if (risk.level === "high") entry.high += 1;
      byMentor.set(student.mentorId, entry);
    }
    const since = history.lastMeeting ? daysBetween(history.lastMeeting, ctx.today) : null;
    if (since === null || since > 14) {
      withoutMeeting14.push({
        studentId: student.id,
        name,
        mentorName: student.mentorId ? (mentorName.get(student.mentorId) ?? null) : null,
        daysSince: since,
      });
    }
    for (const exam of history.exams) {
      const month = exam.date.slice(0, 7);
      const bucket = monthly.get(month) ?? {
        sums: { linguagens: 0, humanas: 0, natureza: 0, matematica: 0, redacao: 0 },
        n: 0,
      };
      for (const area of AREAS) bucket.sums[area] += exam.scores[area];
      bucket.n += 1;
      monthly.set(month, bucket);
    }
  }

  const mentorRows: MentorLoadRow[] = mentors.map((m) => {
    const entry = byMentor.get(m.id) ?? { scores: [], high: 0 };
    return {
      mentorId: m.id,
      name: m.name,
      students: entry.scores.length,
      highRisk: entry.high,
      averageRisk: entry.scores.length
        ? Math.round(entry.scores.reduce((a, b) => a + b, 0) / entry.scores.length)
        : 0,
      meetingsLast30: meetingCounts.find((c) => c.mentorId === m.id)?.total ?? 0,
    };
  });

  const total = portfolio.length;
  return {
    activeStudents: total,
    unassignedStudents: portfolio.filter((p) => !p.student.mentorId).length,
    riskDistribution: distribution,
    highRiskPercent: total ? Math.round((distribution.high / total) * 100) : 0,
    mentors: mentorRows,
    areaEvolution: [...monthly.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([month, { sums, n }]) => ({
        month,
        ...(Object.fromEntries(AREAS.map((a) => [a, Math.round(sums[a] / n)])) as Record<
          Area,
          number
        >),
      })),
    withoutMeeting14: withoutMeeting14.sort((a, b) => (b.daysSince ?? 999) - (a.daysSince ?? 999)),
  };
}

export async function listAllStudentsForAssignment(ctx: ServiceContext) {
  requireRole(ctx, "admin");
  const portfolio = await loadPortfolio(ctx);
  return portfolio
    .map(({ student, name, history }) => ({
      studentId: student.id,
      name,
      mentorId: student.mentorId,
      targetCourse: student.targetCourse,
      enrolledAt: student.enrolledAt,
      risk: riskFor(student, history, ctx.today),
    }))
    .sort(
      (a, b) =>
        Number(a.mentorId !== null) - Number(b.mentorId !== null) ||
        a.name.localeCompare(b.name, "pt-BR"),
    );
}

export async function reassignStudent(ctx: ServiceContext, studentId: string, mentorId: string) {
  requireRole(ctx, "admin");
  const [mentor] = await ctx.db
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.id, mentorId), eq(user.role, "mentor")))
    .limit(1);
  if (!mentor)
    throw new ValidationError("Mentor inválido", [
      { path: "mentorId", message: "Escolha um mentor" },
    ]);
  const [updated] = await ctx.db
    .update(students)
    .set({ mentorId })
    .where(eq(students.id, studentId))
    .returning({ id: students.id, mentorId: students.mentorId });
  if (!updated) throw new NotFoundError("Aluno não encontrado");
  return updated;
}
