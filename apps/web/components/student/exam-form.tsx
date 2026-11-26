"use client";

import { AREAS, AREA_LABELS } from "@mentor-radar/shared";
import { useRef, useState, useTransition } from "react";
import { saveExamAction } from "@/app/actions/student";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input } from "@/components/ui/primitives";

export function ExamForm({ today, nextNumber }: { today: string; nextNumber: number }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ tone: "error" | "success"; text: string } | null>(
    null,
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const onSubmit = (data: FormData) => {
    setFeedback(null);
    setFieldErrors({});
    startTransition(async () => {
      const result = await saveExamAction(Object.fromEntries(data.entries()));
      if (result.ok) {
        setFeedback({
          tone: "success",
          text: `Simulado registrado — média ${result.data.average}.`,
        });
        formRef.current?.reset();
      } else {
        setFeedback({ tone: "error", text: result.error });
        setFieldErrors(result.fieldErrors ?? {});
      }
    });
  };

  return (
    <form ref={formRef} action={onSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome" htmlFor="name" error={fieldErrors.name}>
          <Input id="name" name="name" defaultValue={`Simulado ENEM ${nextNumber}`} required />
        </Field>
        <Field label="Data" htmlFor="date" error={fieldErrors.date}>
          <Input id="date" name="date" type="date" max={today} defaultValue={today} required />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        {AREAS.map((area) => (
          <Field key={area} label={AREA_LABELS[area]} htmlFor={area} error={fieldErrors[area]}>
            <Input
              id={area}
              name={area}
              type="number"
              inputMode="numeric"
              min={0}
              max={1000}
              step={area === "redacao" ? 20 : 1}
              required
              placeholder="0–1000"
            />
          </Field>
        ))}
      </div>
      {feedback && <FormMessage tone={feedback.tone}>{feedback.text}</FormMessage>}
      <Button type="submit" loading={pending}>
        Registrar simulado
      </Button>
    </form>
  );
}
