import { apiRoute } from "@/lib/http";
import { approvePlan } from "@/lib/services/plans";

export const POST = apiRoute<{ id: string }>(({ ctx, params }) => approvePlan(ctx, params.id), {
  roles: ["mentor", "admin"],
});
