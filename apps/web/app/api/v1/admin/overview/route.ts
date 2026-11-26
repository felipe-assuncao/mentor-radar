import { apiRoute } from "@/lib/http";
import { getAdminOverview } from "@/lib/services/admin";

export const GET = apiRoute(({ ctx }) => getAdminOverview(ctx), { roles: ["admin"] });
