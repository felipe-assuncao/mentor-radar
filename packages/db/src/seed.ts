import {
  addDays,
  estimateTriScore,
  generateRulePlan,
  hitsForScore,
  startOfWeek,
  todayISO,
} from "@mentor-radar/core";
import {
  AREAS,
  OBJECTIVE_AREAS,
  SUBJECTS,
  type Area,
  type ObjectiveArea,
  type Subject,
} from "@mentor-radar/shared";
import { hashPassword } from "better-auth/crypto";
import { sql } from "drizzle-orm";
import type { Database } from "./client";
import {
  account,
  checkinSubjects,
  checkins,
  meetingTasks,
  meetings,
  mockExams,
  planItems,
  students,
  user,
  weeklyPlans,
} from "./schema";

/** Contas usadas pelos botões "Entrar como ..." (dados fictícios). */
export const DEMO_ACCOUNTS = {
  admin: { email: "coordenacao@mentorradar.example", name: "Carla Medeiros" },
  mentor: { email: "mentor@mentorradar.example", name: "Dr. Rafael Souza" },
  student: { email: "aluno@mentorradar.example", name: "Ana Beatriz Lima" },
} as const;

export interface SeedOptions {
  /** Senha das contas demo. */
  password: string;
  /** Data de referência (padrão: hoje em Natal). Os 90 dias de histórico terminam nela. */
  today?: string;
  /** Semente do gerador pseudoaleatório — mesma semente, mesmos dados. */
  seed?: number;
  /** Apaga todos os dados antes de popular. */
  reset?: boolean;
  log?: (message: string) => void;
}

export interface SeedSummary {
  users: number;
  students: number;
  checkins: number;
  mockExams: number;
  meetings: number;
  plans: number;
}

/**
 * Perfis de comportamento usados para gerar dados realistas:
 * - constante: estuda quase todo dia, humor bom
 * - melhorando: constância e notas subindo
 * - esfriando: some nas últimas semanas, humor cai, uma área despenca (deve ficar vermelho)
 * - oscilando: primeiros sinais (alguns dias sem check-in, plano atrasado) — deve ficar amarelo
 * - irregular: estuda aos trancos, notas instáveis
 */
type Profile = "constante" | "melhorando" | "esfriando" | "oscilando" | "irregular";

// ------------------------------------------------------------------ aleatoriedade determinística

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Random {
  private next: () => number;
  constructor(seed: number) {
    this.next = mulberry32(seed);
  }
  float(min = 0, max = 1) {
    return min + this.next() * (max - min);
  }
  int(min: number, max: number) {
    return Math.floor(this.float(min, max + 1));
  }
  chance(p: number) {
    return this.next() < p;
  }
  pick<T>(items: readonly T[]): T {
    const item = items[Math.floor(this.next() * items.length)];
    if (item === undefined) throw new Error("lista vazia");
    return item;
  }
  sample<T>(items: readonly T[], count: number): T[] {
    const copy = [...items];
    const out: T[] = [];
    while (out.length < count && copy.length)
      out.push(copy.splice(Math.floor(this.next() * copy.length), 1)[0] as T);
    return out;
  }
  /** Ruído aproximadamente normal (soma de uniformes). */
  noise(spread: number) {
    return (this.next() + this.next() + this.next() - 1.5) * (spread / 1.5);
  }
}

// ------------------------------------------------------------------ dados fictícios

const FIRST_NAMES = [
  "Ana",
  "Beatriz",
  "Lucas",
  "Gabriel",
  "Maria Clara",
  "João Pedro",
  "Júlia",
  "Pedro",
  "Larissa",
  "Rafael",
  "Letícia",
  "Matheus",
  "Isabela",
  "Gustavo",
  "Camila",
  "Felipe",
  "Mariana",
  "Thiago",
  "Lívia",
  "Vinícius",
  "Sofia",
  "Arthur",
  "Luana",
  "Davi",
  "Helena",
  "Enzo",
  "Yasmin",
  "Caio",
  "Lara",
  "Bruno",
] as const;

const LAST_NAMES = [
  "Silva",
  "Souza",
  "Oliveira",
  "Medeiros",
  "Dantas",
  "Fernandes",
  "Cavalcanti",
  "Bezerra",
  "Araújo",
  "Costa",
  "Pereira",
  "Lima",
  "Macedo",
  "Nóbrega",
  "Fonseca",
  "Gurgel",
  "Maia",
  "Rocha",
  "Freitas",
  "Queiroz",
] as const;

const COURSES = [
  { course: "Medicina", score: [740, 800] },
  { course: "Medicina", score: [740, 800] },
  { course: "Medicina", score: [740, 800] },
  { course: "Odontologia", score: [700, 750] },
  { course: "Enfermagem", score: [660, 710] },
  { course: "Direito", score: [680, 740] },
] as const;

const UNIVERSITIES = ["UFRN", "UFRN", "UFPB", "UFPE", "UFC", "UERN", "UFCG"] as const;

const MENTORS = [
  DEMO_ACCOUNTS.mentor.name,
  "Dra. Juliana Cavalcanti",
  "Pedro Henrique Alves",
  "Mariana Fernandes",
] as const;

const MOOD_NOTES: Record<number, readonly string[]> = {
  1: [
    "Não consegui me concentrar hoje.",
    "Dia muito pesado, quase não estudei.",
    "Ansiedade alta com o simulado.",
  ],
  2: ["Cansado, rendi pouco.", "Travei em Química de novo.", "Dormi mal e senti no estudo."],
  3: ["Dia normal.", "Consegui cumprir metade do plano.", "Estudei, mas com muita distração."],
  4: [
    "Bom dia de estudo!",
    "Fiz todas as questões que planejei.",
    "Revisão de Biologia rendeu muito.",
  ],
  5: [
    "Melhor dia da semana!",
    "Acertei quase tudo na lista de Matemática.",
    "Redação fluiu muito bem hoje.",
  ],
};

const MEETING_OPENERS = [
  "Revisamos a rotina da última semana.",
  "Conversamos sobre o resultado do último simulado.",
  "Encontro focado em organização e constância.",
  "Analisamos os erros mais frequentes nas listas.",
] as const;

// ------------------------------------------------------------------ geração

interface StudentSeed {
  id: string;
  userId: string;
  name: string;
  email: string;
  mentorIndex: number | null;
  profile: Profile;
  enrolledDaysAgo: number;
  weakSubjects: Subject[];
  dailyHours: number;
  targetCourse: string;
  targetUniversity: string;
  targetScore: number;
  onboarded: boolean;
}

function uuidFrom(rng: Random): string {
  const hex = Array.from({ length: 32 }, () => rng.int(0, 15).toString(16)).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${(rng.int(0, 3) + 8).toString(16)}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

function slug(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/(^\.|\.$)/g, "");
}

async function insertChunked<T>(
  items: T[],
  size: number,
  insert: (chunk: T[]) => Promise<unknown>,
) {
  for (let i = 0; i < items.length; i += size) await insert(items.slice(i, i + size));
}

export async function resetDatabase(db: Database) {
  await db.execute(
    sql`TRUNCATE TABLE briefings, meeting_tasks, meetings, plan_items, weekly_plans, checkin_subjects, checkins, mock_exams, students, verification, account, session, "user" RESTART IDENTITY CASCADE`,
  );
}

export async function seedDatabase(db: Database, options: SeedOptions): Promise<SeedSummary> {
  const log = options.log ?? (() => {});
  const today = options.today ?? todayISO();
  const rng = new Random(options.seed ?? 20261126);
  const now = new Date();

  if (options.reset) {
    log("Limpando dados existentes...");
    await resetDatabase(db);
  }

  const passwordHash = await hashPassword(options.password);

  // ---------------------------------------------------------------- usuários
  const adminId = "seed-admin";
  const mentorIds = MENTORS.map((_, i) => `seed-mentor-${i + 1}`);
  const userRows: (typeof user.$inferInsert)[] = [
    {
      id: adminId,
      name: DEMO_ACCOUNTS.admin.name,
      email: DEMO_ACCOUNTS.admin.email,
      role: "admin",
      emailVerified: true,
    },
    ...MENTORS.map((name, i) => ({
      id: mentorIds[i] as string,
      name,
      email:
        i === 0
          ? DEMO_ACCOUNTS.mentor.email
          : `${slug(name.replace(/^Dra?\.\s/, ""))}@mentorradar.example`,
      role: "mentor" as const,
      emailVerified: true,
    })),
  ];

  const profilesPerMentor: Profile[] = [
    "melhorando",
    "constante",
    "esfriando",
    "oscilando",
    "melhorando",
    "irregular",
    "constante",
    "esfriando",
    "oscilando",
    "melhorando",
    "constante",
    "irregular",
    "esfriando",
    "oscilando",
    "constante",
  ];
  const mentorSizes = [15, 15, 14, 14];
  const usedNames = new Set<string>([DEMO_ACCOUNTS.student.name]);
  const studentSeeds: StudentSeed[] = [];

  const makeName = () => {
    for (;;) {
      const name = `${rng.pick(FIRST_NAMES)} ${rng.pick(LAST_NAMES)}`;
      if (!usedNames.has(name)) {
        usedNames.add(name);
        return name;
      }
    }
  };

  const buildStudent = (
    index: number,
    mentorIndex: number | null,
    profile: Profile,
    name: string,
    email: string,
  ): StudentSeed => {
    const target = rng.pick(COURSES);
    const isNew = mentorIndex === null;
    return {
      id: uuidFrom(rng),
      userId: `seed-student-${String(index + 1).padStart(2, "0")}`,
      name,
      email,
      mentorIndex,
      profile,
      enrolledDaysAgo: isNew ? rng.int(1, 3) : rng.int(95, 220),
      weakSubjects: rng.sample(
        [
          "quimica",
          "fisica",
          "matematica",
          "biologia",
          "redacao",
          "historia",
          "geografia",
          "portugues",
        ] as Subject[],
        rng.int(1, 3),
      ),
      dailyHours: rng.pick([3, 4, 4, 5, 5, 6, 6, 7, 8]),
      targetCourse: target.course,
      targetUniversity: rng.pick(UNIVERSITIES),
      targetScore: rng.int(target.score[0], target.score[1]),
      onboarded: !isNew || rng.chance(0.5),
    };
  };

  let index = 0;
  mentorSizes.forEach((size, mentorIndex) => {
    for (let k = 0; k < size; k++) {
      const isDemo = mentorIndex === 0 && k === 0;
      const name = isDemo ? DEMO_ACCOUNTS.student.name : makeName();
      const email = isDemo
        ? DEMO_ACCOUNTS.student.email
        : `${slug(name)}.${index + 1}@aluno.mentorradar.example`;
      const profile = profilesPerMentor[k % profilesPerMentor.length] as Profile;
      const s = buildStudent(index, mentorIndex, profile, name, email);
      if (isDemo) {
        Object.assign(s, {
          targetCourse: "Medicina",
          targetUniversity: "UFRN",
          targetScore: 780,
          weakSubjects: ["quimica", "fisica"],
          dailyHours: 6,
          enrolledDaysAgo: 160,
        });
      }
      studentSeeds.push(s);
      index++;
    }
  });
  for (let k = 0; k < 2; k++) {
    const name = makeName();
    studentSeeds.push(
      buildStudent(
        index,
        null,
        "constante",
        name,
        `${slug(name)}.${index + 1}@aluno.mentorradar.example`,
      ),
    );
    index++;
  }

  userRows.push(
    ...studentSeeds.map((s) => ({
      id: s.userId,
      name: s.name,
      email: s.email,
      role: "student" as const,
      emailVerified: true,
    })),
  );

  log(`Criando ${userRows.length} usuários...`);
  await db.insert(user).values(userRows);
  await db.insert(account).values(
    userRows.map((u) => ({
      id: `acc-${u.id}`,
      accountId: u.id,
      providerId: "credential",
      userId: u.id,
      password: passwordHash,
    })),
  );

  await db.insert(students).values(
    studentSeeds.map((s) => ({
      id: s.id,
      userId: s.userId,
      mentorId: s.mentorIndex === null ? null : (mentorIds[s.mentorIndex] as string),
      targetCourse: s.onboarded ? s.targetCourse : null,
      targetUniversity: s.onboarded ? s.targetUniversity : null,
      targetScore: s.onboarded ? s.targetScore : null,
      dailyHours: s.onboarded ? s.dailyHours : null,
      weakSubjects: s.onboarded ? s.weakSubjects : [],
      enrolledAt: addDays(today, -s.enrolledDaysAgo),
      onboardedAt: s.onboarded ? now : null,
    })),
  );

  // ---------------------------------------------------------------- check-ins
  const checkinRows: (typeof checkins.$inferInsert)[] = [];
  const subjectRows: (typeof checkinSubjects.$inferInsert)[] = [];

  for (const s of studentSeeds) {
    if (s.mentorIndex === null) continue;
    const silentDays =
      s.profile === "esfriando" ? rng.int(4, 9) : s.profile === "oscilando" ? rng.int(2, 3) : 0;
    const history = Math.min(90, s.enrolledDaysAgo);
    for (let daysAgo = history - 1; daysAgo >= 0; daysAgo--) {
      const progress = 1 - daysAgo / 90; // 0 → início da janela, 1 → hoje
      let probability: number;
      let minutes: number;
      let mood: number;
      let accuracy: number;

      switch (s.profile) {
        case "constante":
          probability = 0.9;
          minutes = s.dailyHours * 60 * rng.float(0.75, 1.05);
          mood = rng.pick([3, 4, 4, 4, 5, 5]);
          accuracy = rng.float(0.62, 0.74);
          break;
        case "melhorando":
          probability = 0.72 + 0.25 * progress;
          minutes = s.dailyHours * 60 * (0.55 + 0.45 * progress) * rng.float(0.85, 1.1);
          mood = Math.round(3 + 1.6 * progress + rng.noise(0.8));
          accuracy = 0.5 + 0.22 * progress + rng.noise(0.04);
          break;
        case "esfriando": {
          const cooling = daysAgo < 18 ? 1 - daysAgo / 18 : 0; // últimas ~2,5 semanas
          probability = daysAgo < silentDays ? 0 : 0.9 - 0.6 * cooling;
          minutes = s.dailyHours * 60 * (1 - 0.7 * cooling) * rng.float(0.8, 1.05);
          mood = Math.round(4 - 2.4 * cooling + rng.noise(0.7));
          accuracy = 0.66 - 0.12 * cooling + rng.noise(0.04);
          break;
        }
        case "oscilando": {
          const wobble = daysAgo < 12 ? 1 - daysAgo / 12 : 0; // últimos ~12 dias
          probability = daysAgo < silentDays ? 0 : 0.88 - 0.3 * wobble;
          minutes = s.dailyHours * 60 * (1 - 0.35 * wobble) * rng.float(0.8, 1.05);
          mood = Math.round(4 - 1.3 * wobble + rng.noise(0.6));
          accuracy = 0.64 - 0.05 * wobble + rng.noise(0.04);
          break;
        }
        case "irregular":
          probability = 0.55;
          minutes = s.dailyHours * 60 * rng.float(0.3, 1.1);
          mood = rng.int(2, 5);
          accuracy = rng.float(0.45, 0.7);
          break;
      }
      if (daysAgo === 0) probability *= 0.5; // muita gente ainda não registrou o dia de hoje
      if (!rng.chance(probability)) continue;

      const date = addDays(today, -daysAgo);
      const total = Math.max(30, Math.round(minutes / 5) * 5);
      const checkinId = uuidFrom(rng);
      mood = Math.min(5, Math.max(1, mood));
      const questionsDone = Math.max(0, Math.round(total / 5 + rng.noise(8)));
      const questionsCorrect = Math.min(
        questionsDone,
        Math.max(0, Math.round(questionsDone * Math.min(0.95, Math.max(0.2, accuracy)))),
      );

      checkinRows.push({
        id: checkinId,
        studentId: s.id,
        date,
        questionsDone,
        questionsCorrect,
        mood,
        note: rng.chance(0.18) ? rng.pick(MOOD_NOTES[mood] ?? MOOD_NOTES[3] ?? []) : null,
      });

      const pool: Subject[] = [...s.weakSubjects, ...SUBJECTS.filter((x) => x !== "redacao")];
      const chosen = [...new Set(rng.sample(pool, rng.int(2, 4)))];
      if (rng.chance(0.25) && !chosen.includes("redacao")) chosen.push("redacao");
      let remaining = total;
      chosen.forEach((subject, i) => {
        const share =
          i === chosen.length - 1
            ? remaining
            : Math.max(
                5,
                Math.round(((remaining / (chosen.length - i)) * rng.float(0.7, 1.3)) / 5) * 5,
              );
        const portion = Math.min(remaining, share);
        if (portion >= 5) subjectRows.push({ checkinId, subject, minutes: portion });
        remaining -= portion;
      });
    }
  }

  log(`Inserindo ${checkinRows.length} check-ins...`);
  await insertChunked(checkinRows, 500, (chunk) => db.insert(checkins).values(chunk));
  await insertChunked(subjectRows, 1000, (chunk) => db.insert(checkinSubjects).values(chunk));

  // ---------------------------------------------------------------- simulados
  const examRows: (typeof mockExams.$inferInsert)[] = [];
  for (const s of studentSeeds) {
    if (s.mentorIndex === null) continue;
    const base = Object.fromEntries(
      AREAS.map((area) => [area, area === "redacao" ? rng.int(30, 43) * 20 : rng.int(560, 700)]),
    ) as Record<Area, number>;
    const fallingArea = rng.pick(["natureza", "matematica", "humanas", "linguagens"] as const);
    const examDays = [85, 75, 65, 55, 45, 35, 25, 15, 5].filter((d) => d < s.enrolledDaysAgo);

    examDays.forEach((daysAgo, n) => {
      if (s.profile === "esfriando" && daysAgo < 8) return; // pulou o último simulado
      if (s.profile === "irregular" && rng.chance(0.3)) return;
      const scores = {} as Record<Area, number>;
      for (const area of AREAS) {
        let value = base[area];
        switch (s.profile) {
          case "constante":
            value += n * 3 + rng.noise(18);
            break;
          case "melhorando":
            value += n * (area === "redacao" ? 14 : 13) + rng.noise(15);
            break;
          case "esfriando": {
            const late = Math.max(0, n - (examDays.length - 4));
            value += n * 4 + rng.noise(14) - (area === fallingArea ? late * 32 : late * 6);
            break;
          }
          case "oscilando": {
            const late = Math.max(0, n - (examDays.length - 3));
            value += n * 3 + rng.noise(12) - (area === fallingArea ? late * 14 : 0);
            break;
          }
          case "irregular":
            value += rng.noise(45);
            break;
        }
        scores[area] =
          area === "redacao"
            ? Math.round(Math.min(1000, Math.max(360, value)) / 20) * 20
            : Math.round(Math.min(950, Math.max(350, value)));
      }
      // A cada três simulados, um traz a nota TRI pronta; nos outros o aluno registra os acertos
      // e a nota de cada área vira a estimativa TRI (sem sortear nada, para não mexer no resto do seed).
      const row: typeof mockExams.$inferInsert = {
        studentId: s.id,
        date: addDays(today, -daysAgo),
        name: `Simulado ENEM ${n + 1}`,
        ...scores,
      };
      if (n % 3 !== 2) {
        const hits = Object.fromEntries(
          OBJECTIVE_AREAS.map((area) => [area, hitsForScore(area, scores[area])]),
        ) as Record<ObjectiveArea, number>;
        for (const area of OBJECTIVE_AREAS) row[area] = estimateTriScore(area, hits[area]).score;
        Object.assign(row, {
          scoreMode: "hits",
          linguagensHits: hits.linguagens,
          humanasHits: hits.humanas,
          naturezaHits: hits.natureza,
          matematicaHits: hits.matematica,
        });
      }
      examRows.push(row);
    });
  }
  log(`Inserindo ${examRows.length} simulados...`);
  await insertChunked(examRows, 500, (chunk) => db.insert(mockExams).values(chunk));

  // ---------------------------------------------------------------- encontros
  const meetingRows: (typeof meetings.$inferInsert)[] = [];
  const taskRows: (typeof meetingTasks.$inferInsert)[] = [];
  for (const s of studentSeeds) {
    if (s.mentorIndex === null) continue;
    const mentorId = mentorIds[s.mentorIndex] as string;
    const lastGap =
      s.profile === "esfriando"
        ? rng.int(16, 30)
        : s.profile === "oscilando"
          ? rng.int(13, 19)
          : rng.int(1, 9);
    const firstName = s.name.split(" ")[0];
    for (
      let daysAgo = lastGap;
      daysAgo < Math.min(90, s.enrolledDaysAgo);
      daysAgo += rng.int(7, 10)
    ) {
      const weak = rng.pick(s.weakSubjects.length ? s.weakSubjects : (["matematica"] as Subject[]));
      const meetingId = uuidFrom(rng);
      const date = addDays(today, -daysAgo);
      meetingRows.push({
        id: meetingId,
        studentId: s.id,
        mentorId,
        date,
        notes: [
          rng.pick(MEETING_OPENERS),
          `${firstName} relatou dificuldade em ${weak === "redacao" ? "redação" : weak} e ${rng.pick(["cansaço no fim da semana", "dificuldade para manter a rotina", "ansiedade com as provas", "bom ritmo nas listas"])}.`,
          `Combinamos: ${rng.pick(["fazer 20 questões por dia da matéria mais fraca", "refazer a última redação focando na competência 5", "revisar os erros do simulado antes de avançar", "dormir antes da meia-noite nos dias de semana"])}.`,
        ].join(" "),
      });
      const tasks = rng.int(1, 3);
      for (let t = 0; t < tasks; t++) {
        taskRows.push({
          meetingId,
          title: rng.pick([
            "Refazer questões erradas do último simulado",
            "Enviar redação para correção",
            "Montar cronograma de revisão de Química",
            "Assistir aula de revisão de Física",
            "Conversar sobre metas do mês",
            "Fazer lista de Matemática básica",
          ]),
          owner: rng.chance(0.8) ? "student" : "mentor",
          dueDate: addDays(date, 7),
          done: daysAgo > 7 ? rng.chance(0.8) : false,
        });
      }
    }
  }
  log(`Inserindo ${meetingRows.length} encontros...`);
  await insertChunked(meetingRows, 500, (chunk) => db.insert(meetings).values(chunk));
  await insertChunked(taskRows, 1000, (chunk) => db.insert(meetingTasks).values(chunk));

  // ---------------------------------------------------------------- planos semanais
  const currentWeek = startOfWeek(today);
  const planRows: (typeof weeklyPlans.$inferInsert)[] = [];
  const itemRows: (typeof planItems.$inferInsert)[] = [];
  const completionByProfile: Record<Profile, number> = {
    constante: 0.85,
    melhorando: 0.9,
    esfriando: 0.2,
    oscilando: 0.45,
    irregular: 0.5,
  };

  const latestScores = (studentId: string) => {
    const exams = examRows
      .filter((e) => e.studentId === studentId)
      .sort((a, b) => a.date.localeCompare(b.date));
    const last = exams.at(-1);
    return last
      ? (Object.fromEntries(AREAS.map((a) => [a, last[a] as number])) as Record<Area, number>)
      : null;
  };

  studentSeeds.forEach((s, i) => {
    if (s.mentorIndex === null) return;
    const mentorId = mentorIds[s.mentorIndex] as string;
    const weeks: { weekStart: string; status: "approved" | "draft" }[] = [
      { weekStart: addDays(currentWeek, -7), status: "approved" },
      { weekStart: currentWeek, status: "approved" },
    ];
    if (i % 4 === 1) weeks.push({ weekStart: addDays(currentWeek, 7), status: "draft" });

    for (const week of weeks) {
      const draft = generateRulePlan({
        weekStart: week.weekStart,
        weakSubjects: s.weakSubjects,
        dailyHours: s.dailyHours,
        latestScores: latestScores(s.id),
        targetScore: s.targetScore,
      });
      const planId = uuidFrom(rng);
      planRows.push({
        id: planId,
        studentId: s.id,
        weekStart: week.weekStart,
        status: week.status,
        generatedBy: "demo",
        rationale: draft.rationale,
        approvedBy: week.status === "approved" ? mentorId : null,
        approvedAt: week.status === "approved" ? now : null,
      });
      draft.items.forEach((item, position) => {
        const done =
          item.date < today
            ? rng.chance(completionByProfile[s.profile])
            : item.date === today
              ? rng.chance(0.3)
              : false;
        itemRows.push({ planId, ...item, position, done, doneAt: done ? now : null });
      });
    }
  });
  log(`Inserindo ${planRows.length} planos semanais...`);
  await insertChunked(planRows, 500, (chunk) => db.insert(weeklyPlans).values(chunk));
  await insertChunked(itemRows, 1000, (chunk) => db.insert(planItems).values(chunk));

  return {
    users: userRows.length,
    students: studentSeeds.length,
    checkins: checkinRows.length,
    mockExams: examRows.length,
    meetings: meetingRows.length,
    plans: planRows.length,
  };
}
