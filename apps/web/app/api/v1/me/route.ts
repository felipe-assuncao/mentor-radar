import { apiRoute } from "@/lib/http";
import { getMe } from "@/lib/services/students";

export const GET = apiRoute(({ ctx }) => getMe(ctx));
