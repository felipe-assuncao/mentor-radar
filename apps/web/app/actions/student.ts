"use server";

import { checkinInput, mockExamInput, onboardingInput } from "@mentor-radar/shared";
import { revalidatePath } from "next/cache";
import { parseOrThrow, runAction } from "@/lib/actions";
import { upsertCheckin } from "@/lib/services/checkins";
import { createExam } from "@/lib/services/exams";
import { togglePlanItem } from "@/lib/services/plans";
import { completeOnboarding } from "@/lib/services/students";

export async function saveCheckinAction(input: unknown) {
  const result = await runAction(
    ["student"],
    (ctx) => upsertCheckin(ctx, parseOrThrow(checkinInput, input)),
    "Check-in salvo!",
  );
  if (result.ok) revalidatePath("/aluno", "layout");
  return result;
}

export async function saveExamAction(input: unknown) {
  const result = await runAction(
    ["student"],
    (ctx) => createExam(ctx, parseOrThrow(mockExamInput, input)),
    "Simulado registrado!",
  );
  if (result.ok) revalidatePath("/aluno", "layout");
  return result;
}

export async function togglePlanItemAction(itemId: string, done: boolean) {
  const result = await runAction(["student"], (ctx) => togglePlanItem(ctx, itemId, done));
  if (result.ok) revalidatePath("/aluno", "layout");
  return result;
}

export async function saveOnboardingAction(input: unknown) {
  const result = await runAction(["student"], (ctx) =>
    completeOnboarding(ctx, parseOrThrow(onboardingInput, input)),
  );
  if (result.ok) revalidatePath("/aluno", "layout");
  return result;
}
