import { addDays } from "@mentor-radar/core";
import type { CheckinDTO } from "@mentor-radar/shared";
import type { Metadata } from "next";
import { CheckinForm } from "@/components/student/checkin-form";
import { PageHeader } from "@/components/ui/primitives";
import { LATE_CHECKIN_DAYS, listCheckins } from "@/lib/services/checkins";
import { studentPage } from "@/lib/student-page";

export const metadata: Metadata = { title: "Check-in" };

export default async function CheckinPage() {
  const { ctx, profile } = await studentPage();
  const recent = await listCheckins(ctx, undefined, LATE_CHECKIN_DAYS + 1);
  const dates = Array.from({ length: LATE_CHECKIN_DAYS + 1 }, (_, i) => addDays(ctx.today, -i));
  const existing: Record<string, CheckinDTO> = Object.fromEntries(
    recent.filter((c) => dates.includes(c.date)).map((c) => [c.date, c]),
  );

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Check-in do dia"
        description="Registre o que estudou, quantas questões fez e como se sentiu. Leva 30 segundos."
      />
      <CheckinForm dates={dates} existing={existing} weakSubjects={profile.weakSubjects} />
    </div>
  );
}
