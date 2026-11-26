"use client";

import { SUBJECTS, SUBJECT_LABELS, type StudentProfile, type Subject } from "@mentor-radar/shared";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveOnboardingAction } from "@/app/actions/student";
import { Button } from "@/components/ui/button";
import { Card, Field, FormMessage, Input } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export function OnboardingForm({ profile }: { profile: StudentProfile }) {
  const router = useRouter();
  const [weak, setWeak] = useState<Subject[]>(profile.weakSubjects);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const toggleWeak = (s: Subject) =>
    setWeak((current) =>
      current.includes(s)
        ? current.filter((x) => x !== s)
        : current.length >= 6
          ? current
          : [...current, s],
    );

  const onSubmit = (data: FormData) => {
    setError(null);
    startTransition(async () => {
      const result = await saveOnboardingAction({
        ...Object.fromEntries(data.entries()),
        weakSubjects: weak,
      });
      if (result.ok) {
        router.push("/aluno");
        router.refresh();
      } else {
        setError(result.error);
        setFieldErrors(result.fieldErrors ?? {});
      }
    });
  };

  return (
    <form action={onSubmit} className="space-y-6">
      <Card className="grid gap-4 p-5 sm:grid-cols-2">
        <Field label="Curso desejado" htmlFor="targetCourse" error={fieldErrors.targetCourse}>
          <Input
            id="targetCourse"
            name="targetCourse"
            defaultValue={profile.targetCourse ?? "Medicina"}
            required
          />
        </Field>
        <Field label="Universidade" htmlFor="targetUniversity" error={fieldErrors.targetUniversity}>
          <Input
            id="targetUniversity"
            name="targetUniversity"
            defaultValue={profile.targetUniversity ?? "UFRN"}
            required
          />
        </Field>
        <Field
          label="Nota de corte alvo"
          htmlFor="targetScore"
          hint="Média ENEM que você quer alcançar"
          error={fieldErrors.targetScore}
        >
          <Input
            id="targetScore"
            name="targetScore"
            type="number"
            min={300}
            max={1000}
            defaultValue={profile.targetScore ?? 780}
            required
          />
        </Field>
        <Field
          label="Horas por dia para estudar"
          htmlFor="dailyHours"
          error={fieldErrors.dailyHours}
        >
          <Input
            id="dailyHours"
            name="dailyHours"
            type="number"
            min={0.5}
            max={16}
            step={0.5}
            defaultValue={profile.dailyHours ?? 5}
            required
          />
        </Field>
        <Field
          label="Horário do lembrete diário"
          htmlFor="reminderTime"
          hint="Usado pelo app no celular"
          error={fieldErrors.reminderTime}
        >
          <Input
            id="reminderTime"
            name="reminderTime"
            type="time"
            defaultValue={profile.reminderTime}
            required
          />
        </Field>
      </Card>

      <Card className="p-5">
        <fieldset>
          <legend className="font-semibold">Em quais matérias você sente mais dificuldade?</legend>
          <p className="mb-4 text-sm text-muted-foreground">
            Até 6. O plano semanal vai dar mais tempo para elas.
          </p>
          <div className="flex flex-wrap gap-2">
            {SUBJECTS.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={weak.includes(s)}
                onClick={() => toggleWeak(s)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-sm transition-colors",
                  weak.includes(s)
                    ? "border-primary bg-accent font-medium text-accent-foreground"
                    : "hover:bg-muted",
                )}
              >
                {SUBJECT_LABELS[s]}
              </button>
            ))}
          </div>
        </fieldset>
      </Card>

      {error && <FormMessage tone="error">{error}</FormMessage>}
      <Button type="submit" size="lg" loading={pending}>
        Salvar e começar
      </Button>
    </form>
  );
}
