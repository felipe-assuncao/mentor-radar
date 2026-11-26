import { mockExamInput } from "@mentor-radar/shared";
import { NextResponse } from "next/server";
import { apiRoute, parseJson } from "@/lib/http";
import { createExam, listExams } from "@/lib/services/exams";

export const GET = apiRoute(({ req, ctx }) =>
  listExams(ctx, req.nextUrl.searchParams.get("studentId") ?? undefined),
);

export const POST = apiRoute(
  async ({ req, ctx }) =>
    NextResponse.json(await createExam(ctx, await parseJson(req, mockExamInput)), { status: 201 }),
  { roles: ["student"] },
);
