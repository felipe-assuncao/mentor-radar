import { apiRoute } from "@/lib/http";
import { getEvolution } from "@/lib/services/students";

/** Evolução do próprio aluno, ou de `?studentId=` para mentor/coordenação. */
export const GET = apiRoute(({ req, ctx }) =>
  getEvolution(ctx, req.nextUrl.searchParams.get("studentId") ?? undefined),
);
