import { apiRoute } from "@/lib/http";
import { getPlan } from "@/lib/services/plans";

/** Plano da semana (`?week=AAAA-MM-DD` opcional). Alunos só recebem planos aprovados. */
export const GET = apiRoute(async ({ req, ctx }) => ({
  plan: await getPlan(
    ctx,
    req.nextUrl.searchParams.get("studentId") ?? undefined,
    req.nextUrl.searchParams.get("week") ?? undefined,
  ),
}));
