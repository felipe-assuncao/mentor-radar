"use server";

import { reassignInput } from "@mentor-radar/shared";
import { revalidatePath } from "next/cache";
import { parseOrThrow, runAction } from "@/lib/actions";
import { reassignStudent } from "@/lib/services/admin";

export async function reassignAction(studentId: string, mentorId: string) {
  const result = await runAction(
    ["admin"],
    (ctx) => reassignStudent(ctx, studentId, parseOrThrow(reassignInput, { mentorId }).mentorId),
    "Aluno redistribuído.",
  );
  if (result.ok) revalidatePath("/coordenacao", "layout");
  return result;
}
