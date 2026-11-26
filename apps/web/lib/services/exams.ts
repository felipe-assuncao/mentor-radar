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
    .values({ studentId: student.id, ...input })
    .returning();
  if (!row) throw new Error("falha ao salvar simulado");
  return toExamDTO(row);
}
