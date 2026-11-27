import { estimateTriScore } from "@mentor-radar/core";
import { schema } from "@mentor-radar/db";
import type { MockExamDTO, MockExamInput } from "@mentor-radar/shared";
import { desc, eq } from "drizzle-orm";
import { ValidationError } from "../errors";
import { getOwnStudent, resolveStudent } from "./access";
import type { ServiceContext } from "./context";
import { toExamDTO } from "./history";

const { mockExams } = schema;

export async function listExams(ctx: ServiceContext, studentId?: string): Promise<MockExamDTO[]> {
  const student = await resolveStudent(ctx, studentId);
  const rows = await ctx.db
    .select()
    .from(mockExams)
    .where(eq(mockExams.studentId, student.id))
    .orderBy(desc(mockExams.date), desc(mockExams.createdAt));
  return rows.map(toExamDTO);
}

export async function createExam(ctx: ServiceContext, input: MockExamInput): Promise<MockExamDTO> {
  const student = await getOwnStudent(ctx);
  if (input.date > ctx.today) {
    throw new ValidationError("A data do simulado não pode estar no futuro", [
      { path: "date", message: "Data no futuro" },
    ]);
  }
  const [row] = await ctx.db
    .insert(mockExams)
    .values({ studentId: student.id, ...examValues(input) })
    .returning();
  if (!row) throw new Error("falha ao salvar simulado");
  return toExamDTO(row);
}

/**
 * No modo `hits` a nota de cada área é a estimativa TRI calculada aqui, no servidor,
 * e os acertos ficam guardados para o histórico mostrar os dois.
 */
export function examValues(input: MockExamInput) {
  const base = { date: input.date, name: input.name, redacao: input.redacao };
  if (input.mode === "tri") {
    const { linguagens, humanas, natureza, matematica } = input;
    return { ...base, scoreMode: "tri" as const, linguagens, humanas, natureza, matematica };
  }
  const { hits } = input;
  return {
    ...base,
    scoreMode: "hits" as const,
    linguagens: estimateTriScore("linguagens", hits.linguagens).score,
    humanas: estimateTriScore("humanas", hits.humanas).score,
    natureza: estimateTriScore("natureza", hits.natureza).score,
    matematica: estimateTriScore("matematica", hits.matematica).score,
    linguagensHits: hits.linguagens,
    humanasHits: hits.humanas,
    naturezaHits: hits.natureza,
    matematicaHits: hits.matematica,
  };
}
