import { planUpdateInput } from "@mentor-radar/shared";
import { apiRoute, parseJson } from "@/lib/http";
import { updatePlanItems } from "@/lib/services/plans";

export const PUT = apiRoute<{ id: string }>(
  async ({ req, ctx, params }) =>
    updatePlanItems(ctx, params.id, (await parseJson(req, planUpdateInput)).items),
  { roles: ["mentor", "admin"] },
);
