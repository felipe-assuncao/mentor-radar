import { apiRoute } from "@/lib/http";
import { getRadar } from "@/lib/services/radar";

export const GET = apiRoute(
  ({ req, ctx }) => getRadar(ctx, req.nextUrl.searchParams.get("mentorId") ?? undefined),
  { roles: ["mentor", "admin"] },
);
