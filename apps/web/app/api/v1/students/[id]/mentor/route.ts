import { reassignInput } from "@mentor-radar/shared";
import { apiRoute, parseJson } from "@/lib/http";
import { reassignStudent } from "@/lib/services/admin";

export const PATCH = apiRoute<{ id: string }>(
  async ({ req, ctx, params }) =>
    reassignStudent(ctx, params.id, (await parseJson(req, reassignInput)).mentorId),
  { roles: ["admin"] },
);
