/** Áreas avaliadas no ENEM (as quatro provas objetivas + redação). */
export const AREAS = ["linguagens", "humanas", "natureza", "matematica", "redacao"] as const;
export type Area = (typeof AREAS)[number];

export const AREA_LABELS: Record<Area, string> = {
  linguagens: "Linguagens",
  humanas: "Humanas",
  natureza: "Natureza",
  matematica: "Matemática",
  redacao: "Redação",
};

/** As quatro provas objetivas (45 questões cada). A redação tem nota própria de 0 a 1000. */
export const OBJECTIVE_AREAS = ["linguagens", "humanas", "natureza", "matematica"] as const;
export type ObjectiveArea = (typeof OBJECTIVE_AREAS)[number];
export const QUESTIONS_PER_AREA = 45;

/** Como o aluno registra o simulado: pela nota TRI do próprio simulado ou pelos acertos. */
export const EXAM_MODES = ["hits", "tri"] as const;
export type ExamMode = (typeof EXAM_MODES)[number];

export const EXAM_MODE_LABELS: Record<ExamMode, string> = {
  hits: "Por acertos",
  tri: "Nota TRI",
};

/** Matérias que o aluno registra no check-in, cada uma ligada a uma área. */
export const SUBJECTS = [
  "matematica",
  "fisica",
  "quimica",
  "biologia",
  "portugues",
  "literatura",
  "ingles",
  "historia",
  "geografia",
  "filosofia",
  "sociologia",
  "redacao",
] as const;
export type Subject = (typeof SUBJECTS)[number];

export const SUBJECT_LABELS: Record<Subject, string> = {
  matematica: "Matemática",
  fisica: "Física",
  quimica: "Química",
  biologia: "Biologia",
  portugues: "Português",
  literatura: "Literatura",
  ingles: "Inglês",
  historia: "História",
  geografia: "Geografia",
  filosofia: "Filosofia",
  sociologia: "Sociologia",
  redacao: "Redação",
};

export const SUBJECT_AREA: Record<Subject, Area> = {
  matematica: "matematica",
  fisica: "natureza",
  quimica: "natureza",
  biologia: "natureza",
  portugues: "linguagens",
  literatura: "linguagens",
  ingles: "linguagens",
  historia: "humanas",
  geografia: "humanas",
  filosofia: "humanas",
  sociologia: "humanas",
  redacao: "redacao",
};

export const ROLES = ["student", "mentor", "admin"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  student: "Aluno",
  mentor: "Mentor",
  admin: "Coordenação",
};

export const MOOD_LABELS: Record<number, string> = {
  1: "Péssimo",
  2: "Ruim",
  3: "Ok",
  4: "Bom",
  5: "Ótimo",
};

export const RISK_LEVELS = ["low", "medium", "high"] as const;
export type RiskLevel = (typeof RISK_LEVELS)[number];

export const RISK_LEVEL_LABELS: Record<RiskLevel, string> = {
  low: "Estável",
  medium: "Atenção",
  high: "Em risco",
};
