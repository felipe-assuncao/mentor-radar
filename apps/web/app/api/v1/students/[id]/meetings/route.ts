import { meetingInput } from "@mentor-radar/shared";
import { NextResponse } from "next/server";
import { apiRoute, toValidationError } from "@/lib/http";
import { createMeeting, listMeetings } from "@/lib/services/meetings";

export const GET = apiRoute<{ id: string }>(({ ctx, params }) => listMeetings(ctx, params.id));

export const POST = apiRoute<{ id: string }>(
  async ({ req, ctx, params }) => {
    const body: unknown = await req.json().catch(() => null);
    const parsed = meetingInput.safeParse({
      ...(typeof body === "object" ? body : {}),
      studentId: params.id,
    });
    if (!parsed.success) throw toValidationError(parsed.error);
    return NextResponse.json(await createMeeting(ctx, parsed.data), { status: 201 });
  },
  { roles: ["mentor", "admin"] },
);
