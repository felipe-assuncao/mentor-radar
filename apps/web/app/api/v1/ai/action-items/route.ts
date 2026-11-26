import { extractActionsInput } from "@mentor-radar/shared";
import { extractActionItems } from "@/lib/ai/service";
import { apiRoute, parseJson } from "@/lib/http";
import { aiRateLimiter } from "@/lib/rate-limit";

export const POST = apiRoute(
  async ({ req, ctx }) => {
    aiRateLimiter().consume(`${ctx.actor.userId}:actions`);
    const { notes } = await parseJson(req, extractActionsInput);
    return extractActionItems(ctx, notes);
  },
  { roles: ["mentor", "admin"] },
);
