import { addDays, startOfWeek } from "@mentor-radar/core";
import { isoDate } from "@mentor-radar/shared";
import { z } from "zod";
import { createPlanGenerator } from "@/lib/ai/service";
import { apiRoute, parseJson } from "@/lib/http";
import { aiRateLimiter } from "@/lib/rate-limit";
import { generatePlanDraft, getMentorPlans } from "@/lib/services/plans";

export const GET = apiRoute<{ id: string }>(({ ctx, params }) => getMentorPlans(ctx, params.id), {
  roles: ["mentor", "admin"],
});

/** Gera o rascunho do plano (padrão: próxima semana) para o mentor revisar e aprovar. */
export const POST = apiRoute<{ id: string }>(
  async ({ req, ctx, params }) => {
    aiRateLimiter().consume(`${ctx.actor.userId}:plan`);
    const body = await parseJson(req, z.object({ weekStart: isoDate.optional() }));
    const week = body.weekStart ?? addDays(startOfWeek(ctx.today), 7);
    return generatePlanDraft(ctx, params.id, week, createPlanGenerator(ctx));
  },
  { roles: ["mentor", "admin"] },
);
