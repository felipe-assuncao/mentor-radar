import { createHash } from "node:crypto";
import { addDays, daysBetween, formatMinutes, planCompletionToDate } from "@mentor-radar/core";
import { schema } from "@mentor-radar/db";
import {
  AREA_LABELS,
  MOOD_LABELS,
  RISK_LEVEL_LABELS,
  SUBJECT_LABELS,
  type RiskResult,
  type Subject,
} from "@mentor-radar/shared";
import { eq } from "drizzle-orm";
import { resolveStudent, type StudentRow } from "../services/access";
import type { ServiceContext } from "../services/context";
import { loadHistories, riskFor, type StudentHistory } from "../services/history";
import { listMeetings, type MeetingDTO } from "../services/meetings";

export interface StudentAIContext {
  student: StudentRow;
  name: string;
  today: string;
  history: StudentHistory;
  risk: RiskResult;
  meetings: MeetingDTO[];
  planCompletion: number | null;
  /** Texto enviado ao modelo. Só contém dados do próprio aluno, sem e-mail ou identificadores. */
  text: string;
  /** Hash do texto: se nada mudou, o briefing em cache continua válido. */
  hash: string;
}

const AREA_SHORT = {
  linguagens: "LC",
  humanas: "CH",
  natureza: "CN",
  matematica: "MT",
  redacao: "RED",
} as const;

export async function buildStudentContext(
  ctx: ServiceContext,
  studentId: string,
): Promise<StudentAIContext> {
  const student = await resolveStudent(ctx, studentId);
  const [owner] = await ctx.db
    .select({ name: schema.user.name })
    .from(schema.user)
    .where(eq(schema.user.id, student.userId));
  const name = owner?.name ?? "Aluno";
  const history = (await loadHistories(ctx.db, [student.id], ctx.today)).get(
    student.id,
  ) as StudentHistory;
  const meetings = await listMeetings(ctx, student.id, 3);
  const risk = riskFor(student, history, ctx.today);
  const planCompletion = planCompletionToDate(history.currentPlanItems, ctx.today);

  const lines: string[] = [];
  const weak =
    (student.weakSubjects as Subject[]).map((s) => SUBJECT_LABELS[s]).join(", ") ||
    "não informadas";
  lines.push(
    `ALUNO: ${name} — objetivo: ${student.targetCourse ?? "não informado"} (${student.targetUniversity ?? "—"}), nota alvo ${student.targetScore ?? "—"}`,
    `Na plataforma há ${daysBetween(student.enrolledAt, ctx.today)} dias. Horas disponíveis por dia: ${student.dailyHours ?? "—"}. Matérias com dificuldade: ${weak}.`,
    `HOJE: ${ctx.today}`,
    "",
    `RISCO (calculado por regras determinísticas — use como está): ${risk.score}/100 (${RISK_LEVEL_LABELS[risk.level]})`,
    ...(risk.reasons.length
      ? risk.reasons.map((r) => `- ${r.message} (+${r.points})`)
      : ["- Nenhum sinal de risco"]),
    "",
    "CHECK-INS DOS ÚLTIMOS 14 DIAS:",
  );

  const from = addDays(ctx.today, -13);
  const recent = history.checkins.filter((c) => c.date >= from);
  if (!recent.length) lines.push("- Nenhum check-in no período");
  for (const c of recent) {
    const accuracy = c.questionsDone
      ? ` (${Math.round((c.questionsCorrect / c.questionsDone) * 100)}% de acerto)`
      : "";
    const subjects = c.subjects.map((s) => SUBJECT_LABELS[s.subject]).join(", ");
    lines.push(
      `- ${c.date}: ${formatMinutes(c.totalMinutes)} [${subjects}], ${c.questionsDone} questões${accuracy}, humor ${c.mood} (${MOOD_LABELS[c.mood]})${c.note ? ` — "${c.note}"` : ""}`,
    );
  }
  lines.push(`Dias com check-in: ${recent.length} de 14`, "", "SIMULADOS (até 4 mais recentes):");

  const exams = history.exams.slice(-4);
  if (!exams.length) lines.push("- Nenhum simulado registrado");
  for (const e of exams) {
    const parts = (Object.keys(AREA_SHORT) as (keyof typeof AREA_SHORT)[]).map((a) => {
      const hits = a === "redacao" ? undefined : e.hits?.[a];
      return `${AREA_SHORT[a]} ${e.scores[a]}${hits === undefined ? "" : ` (${hits}/45 acertos)`}`;
    });
    const origin = e.mode === "hits" ? " [notas TRI estimadas pelos acertos]" : "";
    lines.push(`- ${e.date} ${e.name}: ${parts.join(" | ")} | média ${e.average}${origin}`);
  }

  lines.push(
    "",
    `PLANO DA SEMANA: ${
      planCompletion === null
        ? "sem tarefas vencidas ainda"
        : `${Math.round(planCompletion * 100)}% das tarefas vencidas concluídas`
    }`,
    "",
    "ÚLTIMOS ENCONTROS COM O MENTOR:",
  );
  if (!meetings.length) lines.push("- Nenhum encontro registrado");
  for (const m of meetings) {
    lines.push(`- ${m.date}: ${m.notes}`);
    const open = m.tasks.filter((t) => !t.done);
    if (open.length) lines.push(`  Tarefas em aberto: ${open.map((t) => t.title).join("; ")}`);
  }
  lines.push(
    "",
    `Legenda das áreas: ${Object.entries(AREA_SHORT)
      .map(([a, s]) => `${s}=${AREA_LABELS[a as keyof typeof AREA_LABELS]}`)
      .join(", ")}`,
  );

  const text = lines.join("\n");
  return {
    student,
    name,
    today: ctx.today,
    history,
    risk,
    meetings,
    planCompletion,
    text,
    hash: createHash("sha256").update(text).digest("hex"),
  };
}
