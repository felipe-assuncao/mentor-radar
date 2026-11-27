"use client";

import { estimateTriScore } from "@mentor-radar/core";
import {
  AREA_LABELS,
  EXAM_MODE_LABELS,
  EXAM_MODES,
  type ExamMode,
  OBJECTIVE_AREAS,
  type ObjectiveArea,
  QUESTIONS_PER_AREA,
} from "@mentor-radar/shared";
import { useRef, useState, useTransition } from "react";
import { saveExamAction } from "@/app/actions/student";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input, Label } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

type HitsState = Record<ObjectiveArea, string>;
const EMPTY_HITS: HitsState = { linguagens: "", humanas: "", natureza: "", matematica: "" };

/** Estimativa ao vivo enquanto o aluno digita os acertos. */
function liveEstimate(area: ObjectiveArea, raw: string) {
  if (raw.trim() === "") return null;
  const hits = Number(raw);
  if (!Number.isInteger(hits) || hits < 0 || hits > QUESTIONS_PER_AREA) return null;
  return estimateTriScore(area, hits);
}

export function ExamForm({ today, nextNumber }: { today: string; nextNumber: number }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [mode, setMode] = useState<ExamMode>("hits");
  const [hits, setHits] = useState<HitsState>(EMPTY_HITS);
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ tone: "error" | "success"; text: string } | null>(
    null,
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const onSubmit = (data: FormData) => {
    setFeedback(null);
    setFieldErrors({});
    const base = { name: data.get("name"), date: data.get("date"), redacao: data.get("redacao") };
    const payload =
      mode === "hits"
        ? { ...base, mode, hits }
        : {
            ...base,
            mode,
            ...Object.fromEntries(OBJECTIVE_AREAS.map((area) => [area, data.get(area)])),
          };
    startTransition(async () => {
      const result = await saveExamAction(payload);
      if (result.ok) {
        const estimated = result.data.mode === "hits" ? " (estimada pelos acertos)" : "";
        setFeedback({
          tone: "success",
          text: `Simulado registrado — média ${result.data.average}${estimated}.`,
        });
        formRef.current?.reset();
        setHits(EMPTY_HITS);
      } else {
        setFeedback({ tone: "error", text: result.error });
        setFieldErrors(result.fieldErrors ?? {});
      }
    });
  };

  return (
    <form ref={formRef} action={onSubmit} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome" htmlFor="name" error={fieldErrors.name}>
          <Input id="name" name="name" defaultValue={`Simulado ENEM ${nextNumber}`} required />
        </Field>
        <Field label="Data" htmlFor="date" error={fieldErrors.date}>
          <Input id="date" name="date" type="date" max={today} defaultValue={today} required />
        </Field>
      </div>

      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium">Como você quer registrar?</legend>
        <div className="inline-flex rounded-lg border bg-muted p-1" role="radiogroup">
          {EXAM_MODES.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={mode === option}
              onClick={() => {
                setMode(option);
                setFieldErrors({});
              }}
              data-testid={`exam-mode-${option}`}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                mode === option
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {EXAM_MODE_LABELS[option]}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          {mode === "hits"
            ? `Digite quantas das ${QUESTIONS_PER_AREA} questões de cada área você acertou. A nota é uma estimativa pelo modelo da TRI; a oficial depende de quais questões você acertou, por isso mostramos uma faixa.`
            : "Use quando o simulado já informa a nota TRI de cada área."}
        </p>
      </fieldset>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        {OBJECTIVE_AREAS.map((area) =>
          mode === "hits" ? (
            <HitsField
              key={`hits-${area}`}
              area={area}
              value={hits[area]}
              error={fieldErrors[`hits.${area}`]}
              onChange={(value) => setHits((current) => ({ ...current, [area]: value }))}
            />
          ) : (
            <Field
              key={`tri-${area}`}
              label={AREA_LABELS[area]}
              htmlFor={area}
              error={fieldErrors[area]}
            >
              <Input
                id={area}
                name={area}
                type="number"
                inputMode="numeric"
                min={0}
                max={1000}
                required
                placeholder="0–1000"
              />
            </Field>
          ),
        )}
        <Field
          label={AREA_LABELS.redacao}
          htmlFor="redacao"
          error={fieldErrors.redacao}
          hint="Nota de 0 a 1000"
        >
          <Input
            id="redacao"
            name="redacao"
            type="number"
            inputMode="numeric"
            min={0}
            max={1000}
            step={20}
            required
            placeholder="0–1000"
          />
        </Field>
      </div>

      {feedback && <FormMessage tone={feedback.tone}>{feedback.text}</FormMessage>}
      <Button type="submit" loading={pending}>
        Registrar simulado
      </Button>
    </form>
  );
}

function HitsField({
  area,
  value,
  error,
  onChange,
}: {
  area: ObjectiveArea;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  const id = `hits-${area}`;
  const estimate = liveEstimate(area, value);
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{AREA_LABELS[area]}</Label>
      <div className="relative">
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={0}
          max={QUESTIONS_PER_AREA}
          required
          placeholder="0"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="pr-12"
          aria-describedby={`${id}-estimate`}
        />
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground">
          /{QUESTIONS_PER_AREA}
        </span>
      </div>
      {error ? (
        <p className="text-xs text-danger" role="alert">
          {error}
        </p>
      ) : (
        <p id={`${id}-estimate`} className="text-xs text-muted-foreground tabular-nums">
          {estimate ? (
            <>
              TRI ≈ <span className="font-semibold text-foreground">{estimate.score}</span>{" "}
              <span className="whitespace-nowrap">
                ({estimate.low}–{estimate.high})
              </span>
            </>
          ) : (
            "TRI ≈ —"
          )}
        </p>
      )}
    </div>
  );
}
