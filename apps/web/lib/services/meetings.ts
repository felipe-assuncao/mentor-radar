import { addDays } from "@mentor-radar/core";
import { schema } from "@mentor-radar/db";
import type { MeetingInput } from "@mentor-radar/shared";
import { desc, eq, inArray } from "drizzle-orm";
import { getAccessibleStudent, requireRole, resolveStudent } from "./access";
import type { ServiceContext } from "./context";

const { meetings, meetingTasks, user } = schema;

export interface MeetingDTO {
  id: string;
  date: string;
  notes: string;
  mentorName: string | null;
  tasks: {
    id: string;
    title: string;
    owner: "student" | "mentor";
    dueDate: string | null;
    done: boolean;
  }[];
}

export async function listMeetings(
  ctx: ServiceContext,
  studentId?: string,
  limit = 10,
): Promise<MeetingDTO[]> {
  const student = await resolveStudent(ctx, studentId);
  const rows = await ctx.db
    .select({ id: meetings.id, date: meetings.date, notes: meetings.notes, mentorName: user.name })
    .from(meetings)
    .leftJoin(user, eq(meetings.mentorId, user.id))
    .where(eq(meetings.studentId, student.id))
    .orderBy(desc(meetings.date), desc(meetings.createdAt))
    .limit(limit);
  if (!rows.length) return [];
  const tasks = await ctx.db
    .select()
    .from(meetingTasks)
    .where(
      inArray(
        meetingTasks.meetingId,
        rows.map((r) => r.id),
      ),
    );
  return rows.map((r) => ({
    ...r,
    tasks: tasks
      .filter((t) => t.meetingId === r.id)
      .map((t) => ({ id: t.id, title: t.title, owner: t.owner, dueDate: t.dueDate, done: t.done })),
  }));
}

export async function createMeeting(ctx: ServiceContext, input: MeetingInput): Promise<MeetingDTO> {
  requireRole(ctx, "mentor", "admin");
  const student = await getAccessibleStudent(ctx, input.studentId);
  const meetingId = await ctx.db.transaction(async (tx) => {
    const [meeting] = await tx
      .insert(meetings)
      .values({
        studentId: student.id,
        mentorId: ctx.actor.userId,
        date: ctx.today,
        notes: input.notes,
      })
      .returning({ id: meetings.id });
    if (!meeting) throw new Error("falha ao salvar encontro");
    if (input.tasks.length) {
      await tx.insert(meetingTasks).values(
        input.tasks.map((t) => ({
          meetingId: meeting.id,
          title: t.title,
          owner: t.owner,
          dueDate: t.dueDate ?? addDays(ctx.today, 7),
        })),
      );
    }
    return meeting.id;
  });
  const [created] = (await listMeetings(ctx, student.id, 1)).filter((m) => m.id === meetingId);
  if (!created) throw new Error("encontro não encontrado após salvar");
  return created;
}
