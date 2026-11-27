import { z } from "zod";
import { AREAS, QUESTIONS_PER_AREA, RISK_LEVELS, ROLES, SUBJECTS } from "./constants";

/** Data no formato AAAA-MM-DD (sem fuso horário). */
export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use o formato AAAA-MM-DD")
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), "Data inválida");

export const subjectSchema = z.enum(SUBJECTS);
export const areaSchema = z.enum(AREAS);
export const roleSchema = z.enum(ROLES);

// ---------------------------------------------------------------- aluno

export const onboardingInput = z.object({
  targetCourse: z.string().trim().min(2, "Informe o curso").max(80),
  targetUniversity: z.string().trim().min(2, "Informe a universidade").max(80),
  targetScore: z.coerce.number().int().min(300).max(1000),
  dailyHours: z.coerce.number().min(0.5).max(16),
  weakSubjects: z.array(subjectSchema).max(6).default([]),
  reminderTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM")
    .default("20:00"),
});
export type OnboardingInput = z.infer<typeof onboardingInput>;

export const checkinInput = z
  .object({
    date: isoDate,
    subjects: z
      .array(
        z.object({
          subject: subjectSchema,
          minutes: z.coerce.number().int().min(5).max(720),
        }),
      )
      .max(SUBJECTS.length)
      .refine(
        (items) => new Set(items.map((item) => item.subject)).size === items.length,
        "Cada matéria só pode aparecer uma vez",
      ),
    questionsDone: z.coerce.number().int().min(0).max(1000),
    questionsCorrect: z.coerce.number().int().min(0).max(1000),
    mood: z.coerce.number().int().min(1).max(5),
    note: z.string().trim().max(280).optional(),
  })
  .refine((value) => value.questionsCorrect <= value.questionsDone, {
    message: "Acertos não podem passar do total de questões",
    path: ["questionsCorrect"],
  })
  .refine((value) => value.subjects.reduce((sum, item) => sum + item.minutes, 0) <= 18 * 60, {
    message: "Total de estudo acima de 18h no dia",
    path: ["subjects"],
  });
export type CheckinInput = z.infer<typeof checkinInput>;

const score = z.coerce.number().int().min(0).max(1000);
const hits = z.coerce.number().int().min(0).max(QUESTIONS_PER_AREA);
const examName = z.string().trim().min(2).max(80);

/**
 * Simulado registrado pela nota TRI que o próprio simulado calculou (modo `tri`)
 * ou pelos acertos de cada área (modo `hits`, a nota vira uma estimativa TRI no servidor).
 * Sem `mode`, vale `tri` — compatível com versões antigas do app.
 */
export const mockExamInput = z.preprocess(
  (value) =>
    value && typeof value === "object" && !("mode" in value) ? { ...value, mode: "tri" } : value,
  z.discriminatedUnion("mode", [
    z.object({
      mode: z.literal("tri"),
      date: isoDate,
      name: examName,
      linguagens: score,
      humanas: score,
      natureza: score,
      matematica: score,
      redacao: score,
    }),
    z.object({
      mode: z.literal("hits"),
      date: isoDate,
      name: examName,
      hits: z.object({ linguagens: hits, humanas: hits, natureza: hits, matematica: hits }),
      redacao: score,
    }),
  ]),
);
export type MockExamInput = z.infer<typeof mockExamInput>;

export const planItemToggleInput = z.object({ done: z.boolean() });

// ---------------------------------------------------------------- mentor

export const meetingInput = z.object({
  studentId: z.uuid(),
  notes: z.string().trim().min(10, "Escreva pelo menos uma frase").max(5000),
  tasks: z
    .array(
      z.object({
        title: z.string().trim().min(3).max(200),
        owner: z.enum(["student", "mentor"]),
        dueDate: isoDate.optional(),
      }),
    )
    .max(20)
    .default([]),
});
export type MeetingInput = z.infer<typeof meetingInput>;

export const planItemSchema = z.object({
  date: isoDate,
  subject: subjectSchema,
  title: z.string().trim().min(3).max(140),
  minutes: z.number().int().min(15).max(300),
});
export type PlanItemDraft = z.infer<typeof planItemSchema>;

/** Saída estruturada da IA para o plano semanal. */
export const weeklyPlanDraft = z.object({
  rationale: z.string().min(10).max(600),
  items: z.array(planItemSchema).min(5).max(60),
});
export type WeeklyPlanDraft = z.infer<typeof weeklyPlanDraft>;

export const planUpdateInput = z.object({
  items: z.array(planItemSchema).min(1).max(60),
});

/** Saída estruturada da IA ao transformar anotações em tarefas. */
export const actionItemsOutput = z.object({
  tasks: z
    .array(
      z.object({
        title: z.string().min(3).max(200),
        owner: z.enum(["student", "mentor"]),
        dueInDays: z.number().int().min(0).max(30).nullable(),
      }),
    )
    .max(12),
});
export type ActionItemsOutput = z.infer<typeof actionItemsOutput>;

export const extractActionsInput = z.object({
  notes: z.string().trim().min(10).max(5000),
});

/** Briefing pré-mentoria, validado depois do streaming. */
export const briefingSchema = z.object({
  summary: z.string().min(10),
  evolution: z.string().min(5),
  alerts: z.array(z.string().min(3)).max(6),
  questions: z.array(z.string().min(5)).length(3),
  actions: z.array(z.string().min(5)).length(3),
});
export type Briefing = z.infer<typeof briefingSchema>;

// ---------------------------------------------------------------- coordenação

export const reassignInput = z.object({
  mentorId: z.string().min(1),
});

// ---------------------------------------------------------------- respostas

export const riskReasonSchema = z.object({
  factor: z.string(),
  points: z.number(),
  message: z.string(),
});

export const riskResultSchema = z.object({
  score: z.number().min(0).max(100),
  level: z.enum(RISK_LEVELS),
  reasons: z.array(riskReasonSchema),
});

export const authRequest = z.object({
  email: z.email("E-mail inválido"),
  password: z.string().min(8, "Mínimo de 8 caracteres"),
});
