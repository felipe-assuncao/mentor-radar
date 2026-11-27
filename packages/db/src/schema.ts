import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

// ============================================================ autenticação (Better Auth)

export const userRole = pgEnum("user_role", ["student", "mentor", "admin"]);

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: userRole("role").notNull().default("student"),
  ...timestamps,
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    ...timestamps,
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    ...timestamps,
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  ...timestamps,
});

// ============================================================ domínio

export const students = pgTable(
  "students",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .unique()
      .references(() => user.id, { onDelete: "cascade" }),
    mentorId: text("mentor_id").references(() => user.id, { onDelete: "set null" }),
    targetCourse: text("target_course"),
    targetUniversity: text("target_university"),
    targetScore: smallint("target_score"),
    dailyHours: real("daily_hours"),
    weakSubjects: text("weak_subjects")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    reminderTime: text("reminder_time").notNull().default("20:00"),
    enrolledAt: date("enrolled_at").notNull().defaultNow(),
    onboardedAt: timestamp("onboarded_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("students_mentor_idx").on(t.mentorId),
    check(
      "students_target_score_range",
      sql`${t.targetScore} IS NULL OR ${t.targetScore} BETWEEN 300 AND 1000`,
    ),
    check(
      "students_daily_hours_range",
      sql`${t.dailyHours} IS NULL OR ${t.dailyHours} BETWEEN 0.5 AND 16`,
    ),
  ],
);

export const checkins = pgTable(
  "checkins",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    questionsDone: integer("questions_done").notNull().default(0),
    questionsCorrect: integer("questions_correct").notNull().default(0),
    mood: smallint("mood").notNull(),
    note: text("note"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("checkins_student_date_uq").on(t.studentId, t.date),
    check("checkins_mood_range", sql`${t.mood} BETWEEN 1 AND 5`),
    check(
      "checkins_questions_valid",
      sql`${t.questionsCorrect} >= 0 AND ${t.questionsCorrect} <= ${t.questionsDone}`,
    ),
  ],
);

export const checkinSubjects = pgTable(
  "checkin_subjects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    checkinId: uuid("checkin_id")
      .notNull()
      .references(() => checkins.id, { onDelete: "cascade" }),
    subject: text("subject").notNull(),
    minutes: integer("minutes").notNull(),
  },
  (t) => [
    uniqueIndex("checkin_subjects_uq").on(t.checkinId, t.subject),
    check("checkin_subjects_minutes_range", sql`${t.minutes} BETWEEN 1 AND 1440`),
  ],
);

/**
 * Como o aluno registrou o simulado:
 * - `tri`: digitou a nota TRI que o próprio simulado calculou;
 * - `hits`: digitou o número de acertos (0 a 45) e a nota de cada área é uma estimativa TRI
 *   (ver `estimateTriScore` em @mentor-radar/core). A redação é sempre a nota de 0 a 1000.
 */
export const examScoreMode = pgEnum("exam_score_mode", ["tri", "hits"]);

export const mockExams = pgTable(
  "mock_exams",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    name: text("name").notNull(),
    scoreMode: examScoreMode("score_mode").notNull().default("tri"),
    // Nota de cada área na escala do ENEM (oficial no modo `tri`, estimada no modo `hits`).
    linguagens: smallint("linguagens").notNull(),
    humanas: smallint("humanas").notNull(),
    natureza: smallint("natureza").notNull(),
    matematica: smallint("matematica").notNull(),
    redacao: smallint("redacao").notNull(),
    // Acertos por área (só no modo `hits`).
    linguagensHits: smallint("linguagens_hits"),
    humanasHits: smallint("humanas_hits"),
    naturezaHits: smallint("natureza_hits"),
    matematicaHits: smallint("matematica_hits"),
    ...timestamps,
  },
  (t) => [
    index("mock_exams_student_date_idx").on(t.studentId, t.date),
    check(
      "mock_exams_scores_range",
      sql`${t.linguagens} BETWEEN 0 AND 1000 AND ${t.humanas} BETWEEN 0 AND 1000 AND ${t.natureza} BETWEEN 0 AND 1000 AND ${t.matematica} BETWEEN 0 AND 1000 AND ${t.redacao} BETWEEN 0 AND 1000`,
    ),
    check(
      "mock_exams_hits_range",
      sql`coalesce(${t.linguagensHits}, 0) BETWEEN 0 AND 45 AND coalesce(${t.humanasHits}, 0) BETWEEN 0 AND 45 AND coalesce(${t.naturezaHits}, 0) BETWEEN 0 AND 45 AND coalesce(${t.matematicaHits}, 0) BETWEEN 0 AND 45`,
    ),
    check(
      "mock_exams_hits_mode",
      sql`${t.scoreMode} = 'tri' OR (${t.linguagensHits} IS NOT NULL AND ${t.humanasHits} IS NOT NULL AND ${t.naturezaHits} IS NOT NULL AND ${t.matematicaHits} IS NOT NULL)`,
    ),
  ],
);

export const planStatus = pgEnum("plan_status", ["draft", "approved"]);
export const planSource = pgEnum("plan_source", ["ai", "demo", "mentor"]);

export const weeklyPlans = pgTable(
  "weekly_plans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    weekStart: date("week_start").notNull(),
    status: planStatus("status").notNull().default("draft"),
    generatedBy: planSource("generated_by").notNull(),
    rationale: text("rationale"),
    approvedBy: text("approved_by").references(() => user.id, { onDelete: "set null" }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [uniqueIndex("weekly_plans_student_week_uq").on(t.studentId, t.weekStart)],
);

export const planItems = pgTable(
  "plan_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => weeklyPlans.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    subject: text("subject").notNull(),
    title: text("title").notNull(),
    minutes: integer("minutes").notNull(),
    done: boolean("done").notNull().default(false),
    doneAt: timestamp("done_at", { withTimezone: true }),
    position: smallint("position").notNull().default(0),
  },
  (t) => [
    index("plan_items_plan_idx").on(t.planId, t.date),
    check("plan_items_minutes_range", sql`${t.minutes} BETWEEN 5 AND 600`),
  ],
);

export const meetings = pgTable(
  "meetings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    mentorId: text("mentor_id").references(() => user.id, { onDelete: "set null" }),
    date: date("date").notNull(),
    notes: text("notes").notNull(),
    ...timestamps,
  },
  (t) => [index("meetings_student_date_idx").on(t.studentId, t.date)],
);

export const taskOwner = pgEnum("task_owner", ["student", "mentor"]);

export const meetingTasks = pgTable(
  "meeting_tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    meetingId: uuid("meeting_id")
      .notNull()
      .references(() => meetings.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    owner: taskOwner("owner").notNull(),
    dueDate: date("due_date"),
    done: boolean("done").notNull().default(false),
  },
  (t) => [index("meeting_tasks_meeting_idx").on(t.meetingId)],
);

/** Cache do briefing pré-mentoria: só é regerado quando os dados do aluno mudam. */
export const briefings = pgTable(
  "briefings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    dataHash: text("data_hash").notNull(),
    content: jsonb("content").notNull(),
    markdown: text("markdown").notNull(),
    source: text("source").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("briefings_student_uq").on(t.studentId)],
);

// ============================================================ relações

export const userRelations = relations(user, ({ one, many }) => ({
  student: one(students, { fields: [user.id], references: [students.userId] }),
  mentees: many(students, { relationName: "mentor" }),
}));

export const studentRelations = relations(students, ({ one, many }) => ({
  user: one(user, { fields: [students.userId], references: [user.id] }),
  mentor: one(user, { fields: [students.mentorId], references: [user.id], relationName: "mentor" }),
  checkins: many(checkins),
  mockExams: many(mockExams),
  plans: many(weeklyPlans),
  meetings: many(meetings),
}));

export const checkinRelations = relations(checkins, ({ one, many }) => ({
  student: one(students, { fields: [checkins.studentId], references: [students.id] }),
  subjects: many(checkinSubjects),
}));

export const checkinSubjectRelations = relations(checkinSubjects, ({ one }) => ({
  checkin: one(checkins, { fields: [checkinSubjects.checkinId], references: [checkins.id] }),
}));

export const mockExamRelations = relations(mockExams, ({ one }) => ({
  student: one(students, { fields: [mockExams.studentId], references: [students.id] }),
}));

export const weeklyPlanRelations = relations(weeklyPlans, ({ one, many }) => ({
  student: one(students, { fields: [weeklyPlans.studentId], references: [students.id] }),
  items: many(planItems),
}));

export const planItemRelations = relations(planItems, ({ one }) => ({
  plan: one(weeklyPlans, { fields: [planItems.planId], references: [weeklyPlans.id] }),
}));

export const meetingRelations = relations(meetings, ({ one, many }) => ({
  student: one(students, { fields: [meetings.studentId], references: [students.id] }),
  mentor: one(user, { fields: [meetings.mentorId], references: [user.id] }),
  tasks: many(meetingTasks),
}));

export const meetingTaskRelations = relations(meetingTasks, ({ one }) => ({
  meeting: one(meetings, { fields: [meetingTasks.meetingId], references: [meetings.id] }),
}));
