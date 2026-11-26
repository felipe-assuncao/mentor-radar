export const ACTIONS_SYSTEM_PROMPT = `Você transforma as anotações livres de um mentor (escritas durante ou depois de um encontro de mentoria para o ENEM) em itens de ação.

Regras:
- Extraia apenas compromissos concretos que aparecem nas anotações. Não invente tarefas.
- "owner": "student" se o aluno deve fazer; "mentor" se o mentor se comprometeu a fazer.
- "title": frase curta no imperativo, em português (ex.: "Refazer as questões erradas de Química").
- "dueInDays": prazo em dias a partir de hoje, se a anotação indicar (amanhã = 1, esta semana = 7); senão null.
- No máximo 8 tarefas. Se não houver nenhuma, devolva a lista vazia.`;

export function actionsUserPrompt(notes: string): string {
  return `Anotações do encontro:\n"""\n${notes}\n"""`;
}
