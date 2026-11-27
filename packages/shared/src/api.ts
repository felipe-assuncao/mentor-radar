import type { Area, ExamMode, ObjectiveArea, RiskLevel, Role, Subject } from "./constants";

/**
 * Tipos das respostas da API v1. Web e mobile importam daqui,
 * então qualquer mudança de contrato quebra o typecheck dos dois lados.
 */

export interface ApiError {
  error: { code: string; message: string; issues?: { path: string; message: string }[] };
}

export interface RiskReason {
  factor: string;
  points: number;
  message: string;
}

export interface RiskResult {
  score: number;
  level: RiskLevel;
  reasons: RiskReason[];
}

export interface MeResponse {
  user: { id: string; name: string; email: string; role: Role };
  student: StudentProfile | null;
}

export interface StudentProfile {
  id: string;
  name: string;
  targetCourse: string | null;
  targetUniversity: string | null;
  targetScore: number | null;
  dailyHours: number | null;
  weakSubjects: Subject[];
  reminderTime: string;
  onboarded: boolean;
  mentor: { id: string; name: string } | null;
}

export interface CheckinDTO {
  id: string;
  date: string;
  subjects: { subject: Subject; minutes: number }[];
  totalMinutes: number;
  questionsDone: number;
  questionsCorrect: number;
  mood: number;
  note: string | null;
}

export interface MockExamDTO {
  id: string;
  date: string;
  name: string;
  /** `tri`: notas do próprio simulado. `hits`: notas estimadas a partir dos acertos. */
  mode: ExamMode;
  /** Nota por área na escala do ENEM (estimada quando `mode` é `hits`). */
  scores: Record<Area, number>;
  /** Acertos por área (de 0 a 45), só no modo `hits`. */
  hits: Record<ObjectiveArea, number> | null;
  average: number;
}

export interface PlanItemDTO {
  id: string;
  date: string;
  subject: Subject;
  title: string;
  minutes: number;
  done: boolean;
}

export interface WeeklyPlanDTO {
  id: string;
  weekStart: string;
  status: "draft" | "approved";
  rationale: string | null;
  generatedBy: "ai" | "demo" | "mentor";
  items: PlanItemDTO[];
  completion: number;
}

export interface EvolutionDTO {
  streak: number;
  heatmap: { date: string; minutes: number }[];
  scoresOverTime: ({ date: string; name: string; average: number } & Record<Area, number>)[];
  latestAverage: number | null;
  targetScore: number | null;
  gapToTarget: number | null;
  last7: { minutes: number; questions: number; accuracy: number | null; mood: number | null };
  risk: RiskResult;
}

export interface RadarRow {
  studentId: string;
  name: string;
  targetCourse: string | null;
  lastCheckin: string | null;
  lastMeeting: string | null;
  latestAverage: number | null;
  risk: RiskResult;
  pendingPlan: boolean;
}

export interface MentorLoadRow {
  mentorId: string;
  name: string;
  students: number;
  highRisk: number;
  averageRisk: number;
  meetingsLast30: number;
}

export interface AdminOverview {
  activeStudents: number;
  unassignedStudents: number;
  riskDistribution: Record<RiskLevel, number>;
  highRiskPercent: number;
  mentors: MentorLoadRow[];
  areaEvolution: ({ month: string } & Record<Area, number>)[];
  withoutMeeting14: {
    studentId: string;
    name: string;
    mentorName: string | null;
    daysSince: number | null;
  }[];
}
