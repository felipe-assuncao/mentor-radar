import { briefingSchema, type Briefing } from "@mentor-radar/shared";

/**
 * O briefing é transmitido em Markdown (para aparecer na tela enquanto é gerado)
 * com títulos fixos. No fim, o texto é convertido para o objeto `Briefing` e validado com Zod.
 */
export const BRIEFING_HEADINGS = {
  summary: "Resumo",
  evolution: "Evolução",
  alerts: "Alertas",
  questions: "Perguntas sugeridas",
  actions: "Ações recomendadas",
} as const satisfies Record<keyof Briefing, string>;

type Key = keyof typeof BRIEFING_HEADINGS;

function normalize(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

const HEADING_TO_KEY = new Map<string, Key>(
  (Object.entries(BRIEFING_HEADINGS) as [Key, string][]).map(([key, title]) => [
    normalize(title),
    key,
  ]),
);

function listItems(block: string): string[] {
  return block
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => /^([-*•]|\d+[.)])\s+/.test(line))
    .map((line) => line.replace(/^([-*•]|\d+[.)])\s+/, "").trim())
    .filter(Boolean);
}

export function parseBriefingMarkdown(
  markdown: string,
): { ok: true; briefing: Briefing } | { ok: false; error: string } {
  const sections = new Map<Key, string>();
  let current: Key | null = null;
  const buffer: string[] = [];

  const flush = () => {
    if (current) sections.set(current, buffer.join("\n").trim());
    buffer.length = 0;
  };

  for (const line of markdown.split("\n")) {
    const heading = /^#{1,4}\s+(.+?)\s*$/.exec(line);
    if (heading?.[1]) {
      flush();
      current = HEADING_TO_KEY.get(normalize(heading[1])) ?? null;
      continue;
    }
    if (current) buffer.push(line);
  }
  flush();

  const alerts = listItems(sections.get("alerts") ?? "");
  const candidate = {
    summary: sections.get("summary") ?? "",
    evolution: sections.get("evolution") ?? "",
    alerts: alerts.filter((a) => !/^nenhum/i.test(a)),
    questions: listItems(sections.get("questions") ?? "").slice(0, 3),
    actions: listItems(sections.get("actions") ?? "").slice(0, 3),
  };
  const parsed = briefingSchema.safeParse(candidate);
  if (!parsed.success)
    return {
      ok: false,
      error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
    };
  return { ok: true, briefing: parsed.data };
}

export function briefingToMarkdown(b: Briefing): string {
  return [
    `## ${BRIEFING_HEADINGS.summary}`,
    b.summary,
    "",
    `## ${BRIEFING_HEADINGS.evolution}`,
    b.evolution,
    "",
    `## ${BRIEFING_HEADINGS.alerts}`,
    ...(b.alerts.length
      ? b.alerts.map((a) => `- ${a}`)
      : ["- Nenhum alerta relevante no momento."]),
    "",
    `## ${BRIEFING_HEADINGS.questions}`,
    ...b.questions.map((q, i) => `${i + 1}. ${q}`),
    "",
    `## ${BRIEFING_HEADINGS.actions}`,
    ...b.actions.map((a, i) => `${i + 1}. ${a}`),
  ].join("\n");
}
