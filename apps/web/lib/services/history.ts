import {
  addDays,
  averageScore,
  computeRisk,
  planCompletionToDate,
  startOfWeek,
  type RiskInput,
} from "@mentor-radar/core";
import { schema, type Database } from "@mentor-radar/db";
import {
  AREAS,
  type Area,
  type CheckinDTO,
  type MockExamDTO,
  type RiskResult,
  type Subject,
} from "@mentor-radar/shared";
import { and, desc, eq, gte, inArray, max, sql } from "drizzle-orm";
import type { StudentRow } from "./access";

const { checkins, checkinSubjects, mockExams, meetings, weeklyPlans, planItems } = schema;

export interface StudentHistory {
  /** Check-ins dos últimos 90 dias, do mais recente para o mais antigo. */
  checkins: CheckinDTO[];
  /** Todos os simulados, do mais antigo para o mais recente. */
  exams: MockExamDTO[];
  lastMeeting: string | null;
  /** Itens do plano aprovado da semana atual. */
  currentPlanItems: { date: string; done: boolean }[];
}

export function toExamDTO(row: typeof mockExams.$inferSelect): MockExamDTO {
  const scores = Object.fromEntries(AREAS.map((a) => [a, row[a]])) as Record<Area, number>;
  const hits =
    row.scoreMode === "hits"
      ? {
          linguagens: row.linguagensHits ?? 0,
          humanas: row.humanasHits ?? 0,
          natureza: row.naturezaHits ?? 0,
          matematica: row.matematicaHits ?? 0,
        }
      : null;
  return {
    id: row.id,
    date: row.date,
    name: row.name,
    mode: row.scoreMode,
    scores,
    hits,
    average: averageScore(scores),
  };
}

/**
 * Carrega, em poucas consultas, o histórico de vários alunos de uma vez
 * (evita N+1 no radar do mentor e no painel da coordenação).
 */
export async function loadHistories(
  db: Database,
  studentIds: string[],
  today: string,
): Promise<Map<string, StudentHistory>> {
  const result = new Map<string, StudentHistory>(
    studentIds.map((id) => [
      id,
      { checkins: [], exams: [], lastMeeting: null, currentPlanItems: [] },
    ]),
  );
  if (studentIds.length === 0) return result;

  const from = addDays(today, -89);
  const weekStart = startOfWeek(today);

  const [checkinRows, examRows, meetingRows, planRows] = await Promise.all([
    db
      .select({
        id: checkins.id,
        studentId: checkins.studentId,
        date: checkins.date,
        questionsDone: checkins.questionsDone,
        questionsCorrect: checkins.questionsCorrect,
        mood: checkins.mood,
        note: checkins.note,
        subjects: sql<{ subject: Subject; minutes: number }[]>`coalesce(
          json_agg(json_build_object('subject', ${checkinSubjects.subject}, 'minutes', ${checkinSubjects.minutes}))
          filter (where ${checkinSubjects.id} is not null), '[]'::json)`,
      })
      .from(checkins)
      .leftJoin(checkinSubjects, eq(checkinSubjects.checkinId, checkins.id))
      .where(and(inArray(checkins.studentId, studentIds), gte(checkins.date, from)))
      .groupBy(checkins.id)
      .orderBy(desc(checkins.date)),
    db
      .select()
      .from(mockExams)
      .where(inArray(mockExams.studentId, studentIds))
      .orderBy(mockExams.date),
    db
      .select({ studentId: meetings.studentId, last: max(meetings.date) })
      .from(meetings)
      .where(inArray(meetings.studentId, studentIds))
      .groupBy(meetings.studentId),
    db
      .select({ studentId: weeklyPlans.studentId, date: planItems.date, done: planItems.done })
      .from(planItems)
      .innerJoin(weeklyPlans, eq(planItems.planId, weeklyPlans.id))
      .where(
        and(
          inArray(weeklyPlans.studentId, studentIds),
          eq(weeklyPlans.weekStart, weekStart),
          eq(weeklyPlans.status, "approved"),
        ),
      ),
  ]);

  for (const row of checkinRows) {
    const subjects = row.subjects ?? [];
    result.get(row.studentId)?.checkins.push({
      id: row.id,
      date: row.date,
      subjects,
      totalMinutes: subjects.reduce((sum, s) => sum + s.minutes, 0),
      questionsDone: row.questionsDone,
      questionsCorrect: row.questionsCorrect,
      mood: row.mood,
      note: row.note,
    });
  }
  for (const row of examRows) result.get(row.studentId)?.exams.push(toExamDTO(row));
  for (const row of meetingRows) {
    const h = result.get(row.studentId);
    if (h) h.lastMeeting = row.last;
  }
  for (const row of planRows)
    result.get(row.studentId)?.currentPlanItems.push({ date: row.date, done: row.done });

  return result;
}

export function buildRiskInput(
  student: StudentRow,
  history: StudentHistory,
  today: string,
): RiskInput {
  return {
    today,
    enrolledAt: student.enrolledAt,
    checkins: history.checkins.map((c) => ({
      date: c.date,
      minutes: c.totalMinutes,
      mood: c.mood,
    })),
    mockExams: history.exams.map((e) => ({ date: e.date, scores: e.scores })),
    planCompletion: planCompletionToDate(history.currentPlanItems, today),
    lastMeetingDate: history.lastMeeting,
  };
}

export function riskFor(student: StudentRow, history: StudentHistory, today: string): RiskResult {
  return computeRisk(buildRiskInput(student, history, today));
}
