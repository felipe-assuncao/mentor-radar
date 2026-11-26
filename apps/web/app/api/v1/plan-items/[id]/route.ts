import { planItemToggleInput } from "@mentor-radar/shared";
import { apiRoute, parseJson } from "@/lib/http";
import { togglePlanItem } from "@/lib/services/plans";

export const PATCH = apiRoute<{ id: string }>(
  async ({ req, ctx, params }) =>
    togglePlanItem(ctx, params.id, (await parseJson(req, planItemToggleInput)).done),
  { roles: ["student"] },
);
