"use server";

import { addDays, startOfWeek } from "@mentor-radar/core";
import { extractActionsInput, meetingInput } from "@mentor-radar/shared";
import { revalidatePath } from "next/cache";
import { createPlanGenerator, extractActionItems } from "@/lib/ai/service";
import { parseOrThrow, runAction } from "@/lib/actions";
import { aiRateLimiter } from "@/lib/rate-limit";
import { createMeeting } from "@/lib/services/meetings";
import { approvePlan, generatePlanDraft, removePlanItem } from "@/lib/services/plans";

const MENTOR_ROLES = ["mentor", "admin"] as const;

function revalidateStudent(studentId: string) {
  revalidatePath(`/mentor/alunos/${studentId}`);
  revalidatePath("/mentor");
}

export async function generatePlanAction(studentId: string) {
  const result = await runAction(
    [...MENTOR_ROLES],
    async (ctx) => {
      aiRateLimiter().consume(`${ctx.actor.userId}:plan`);
      return generatePlanDraft(
        ctx,
        studentId,
        addDays(startOfWeek(ctx.today), 7),
        createPlanGenerator(ctx),
      );
    },
    "Rascunho gerado. Revise e aprove para liberar ao aluno.",
  );
  if (result.ok) revalidateStudent(studentId);
  return result;
}

export async function approvePlanAction(studentId: string, planId: string) {
  const result = await runAction(
    [...MENTOR_ROLES],
    (ctx) => approvePlan(ctx, planId),
    "Plano aprovado e liberado para o aluno.",
  );
  if (result.ok) revalidateStudent(studentId);
  return result;
}

export async function removePlanItemAction(studentId: string, planId: string, itemId: string) {
  const result = await runAction([...MENTOR_ROLES], (ctx) => removePlanItem(ctx, planId, itemId));
  if (result.ok) revalidateStudent(studentId);
  return result;
}

export async function saveMeetingAction(input: unknown) {
  let studentId = "";
  const result = await runAction(
    [...MENTOR_ROLES],
    (ctx) => {
      const data = parseOrThrow(meetingInput, input);
      studentId = data.studentId;
      return createMeeting(ctx, data);
    },
    "Encontro registrado.",
  );
  if (result.ok) revalidateStudent(studentId);
  return result;
}

export async function extractActionsAction(notes: string) {
  return runAction([...MENTOR_ROLES], async (ctx) => {
    aiRateLimiter().consume(`${ctx.actor.userId}:actions`);
    return extractActionItems(ctx, parseOrThrow(extractActionsInput, { notes }).notes);
  });
}
