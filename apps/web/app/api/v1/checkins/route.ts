import { checkinInput } from "@mentor-radar/shared";
import { NextResponse } from "next/server";
import { apiRoute, parseJson } from "@/lib/http";
import { listCheckins, upsertCheckin } from "@/lib/services/checkins";

export const GET = apiRoute(({ req, ctx }) => {
  const limit = Math.min(90, Number(req.nextUrl.searchParams.get("limit") ?? 30) || 30);
  return listCheckins(ctx, req.nextUrl.searchParams.get("studentId") ?? undefined, limit);
});

/** Idempotente por data: o app mobile pode reenviar check-ins feitos offline. */
export const POST = apiRoute(
  async ({ req, ctx }) =>
    NextResponse.json(await upsertCheckin(ctx, await parseJson(req, checkinInput)), {
      status: 201,
    }),
  { roles: ["student"] },
);
