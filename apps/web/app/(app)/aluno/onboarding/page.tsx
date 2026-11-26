import type { Metadata } from "next";
import { OnboardingForm } from "@/components/student/onboarding-form";
import { PageHeader } from "@/components/ui/primitives";
import { requireContext } from "@/lib/session";
import { getStudentProfile } from "@/lib/services/students";

export const metadata: Metadata = { title: "Seu objetivo" };

export default async function OnboardingPage() {
  const ctx = await requireContext("student");
  const profile = await getStudentProfile(ctx);
  return (
    <div className="max-w-3xl">
      <PageHeader
        eyebrow="Bem-vindo(a) ao Mentor Radar"
        title="Qual é o seu objetivo?"
        description="Essas informações ajudam seu mentor e o plano semanal a focarem no que mais importa para você."
      />
      <OnboardingForm profile={profile} />
    </div>
  );
}
