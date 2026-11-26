"use client";

import { formatMinutes } from "@mentor-radar/core";
import {
  MOOD_LABELS,
  SUBJECTS,
  SUBJECT_LABELS,
  type CheckinDTO,
  type Subject,
} from "@mentor-radar/shared";
import { Angry, CircleCheck, Frown, Laugh, Meh, Minus, Plus, Smile } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { saveCheckinAction } from "@/app/actions/student";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card, Field, FormMessage, Input, Select, Textarea } from "@/components/ui/primitives";
import { cn, formatWeekday } from "@/lib/utils";

const MOOD_ICONS = { 1: Angry, 2: Frown, 3: Meh, 4: Smile, 5: Laugh } as const;

interface Props {
  dates: string[];
  existing: Record<string, CheckinDTO>;
  weakSubjects: Subject[];
}

function stateFrom(checkin: CheckinDTO | undefined) {
  return {
    subjects: new Map<Subject, number>(checkin?.subjects.map((s) => [s.subject, s.minutes]) ?? []),
    questionsDone: checkin?.questionsDone ?? 0,
    questionsCorrect: checkin?.questionsCorrect ?? 0,
    mood: checkin?.mood ?? 0,
    note: checkin?.note ?? "",
  };
}

export function CheckinForm({ dates, existing, weakSubjects }: Props) {
  const [date, setDate] = useState(dates[0] ?? "");
  const [form, setForm] = useState(() => stateFrom(existing[dates[0] ?? ""]));
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);

  const ordered = useMemo(
    () => [...weakSubjects, ...SUBJECTS.filter((s) => !weakSubjects.includes(s))],
    [weakSubjects],
  );
  const total = [...form.subjects.values()].reduce((a, b) => a + b, 0);
  const isEdit = Boolean(existing[date]);

  const changeDate = (value: string) => {
    setDate(value);
    setForm(stateFrom(existing[value]));
    setSaved(false);
  };

  const setMinutes = (subject: Subject, minutes: number | null) =>
    setForm((f) => {
      const subjects = new Map(f.subjects);
      if (minutes === null || minutes <= 0) subjects.delete(subject);
      else subjects.set(subject, Math.min(720, minutes));
      return { ...f, subjects };
    });

  const submit = () => {
    setError(null);
    setFieldErrors({});
    if (!form.mood) {
      setFieldErrors({ mood: "Escolha como foi o seu dia" });
      return;
    }
    startTransition(async () => {
      const result = await saveCheckinAction({
        date,
        subjects: [...form.subjects.entries()].map(([subject, minutes]) => ({ subject, minutes })),
        questionsDone: form.questionsDone,
        questionsCorrect: form.questionsCorrect,
        mood: form.mood,
        note: form.note.trim() || undefined,
      });
      if (result.ok) setSaved(true);
      else {
        setError(result.error);
        setFieldErrors(result.fieldErrors ?? {});
      }
    });
  };

  if (saved) {
    return (
      <Card className="flex flex-col items-center gap-4 p-10 text-center" role="status">
        <div className="flex size-14 items-center justify-center rounded-full bg-success-soft text-success">
          <CircleCheck className="size-7" aria-hidden />
        </div>
        <div className="space-y-1">
          <p className="text-lg font-semibold">Check-in registrado!</p>
          <p className="text-sm text-muted-foreground">
            {formatMinutes(total)} de estudo e {form.questionsDone} questões. Seu mentor já consegue
            ver.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <Link href="/aluno" className={buttonClasses("default")}>
            Ver minha evolução
          </Link>
          <Button variant="outline" onClick={() => setSaved(false)}>
            Editar
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <Card className="p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <Field label="Dia" htmlFor="date" className="sm:w-56">
            <Select id="date" value={date} onChange={(e) => changeDate(e.target.value)}>
              {dates.map((d, i) => (
                <option key={d} value={d}>
                  {i === 0 ? "Hoje" : i === 1 ? "Ontem" : formatWeekday(d)}{" "}
                  {existing[d] ? "· registrado" : ""}
                </option>
              ))}
            </Select>
          </Field>
          {isEdit && (
            <p className="text-sm text-muted-foreground">
              Você já registrou este dia — salvar vai atualizar.
            </p>
          )}
        </div>
      </Card>

      <Card className="p-5">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="font-semibold">O que você estudou?</h2>
          <span className="text-sm tabular-nums text-muted-foreground" aria-live="polite">
            Total: <strong className="text-foreground">{formatMinutes(total)}</strong>
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {ordered.map((subject) => {
            const minutes = form.subjects.get(subject);
            const selected = minutes !== undefined;
            return (
              <div
                key={subject}
                className={cn(
                  "flex flex-col gap-2 rounded-lg border p-2.5 transition-colors",
                  selected ? "border-primary bg-accent/60" : "hover:bg-muted",
                )}
              >
                <button
                  type="button"
                  onClick={() => setMinutes(subject, selected ? null : 60)}
                  aria-pressed={selected}
                  aria-label={`${SUBJECT_LABELS[subject]}${weakSubjects.includes(subject) ? " (foco)" : ""}`}
                  className="flex items-center justify-between text-left text-sm font-medium"
                >
                  <span>{SUBJECT_LABELS[subject]}</span>
                  {weakSubjects.includes(subject) && (
                    <span
                      className="text-[10px] font-normal text-muted-foreground"
                      title="Matéria marcada como ponto fraco"
                    >
                      foco
                    </span>
                  )}
                </button>
                {selected && (
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() => setMinutes(subject, (minutes ?? 0) - 15)}
                      className={buttonClasses("outline", "icon", "size-7")}
                      aria-label={`Menos 15 minutos de ${SUBJECT_LABELS[subject]}`}
                    >
                      <Minus aria-hidden />
                    </button>
                    <span className="text-sm tabular-nums">{formatMinutes(minutes ?? 0)}</span>
                    <button
                      type="button"
                      onClick={() => setMinutes(subject, (minutes ?? 0) + 15)}
                      className={buttonClasses("outline", "icon", "size-7")}
                      aria-label={`Mais 15 minutos de ${SUBJECT_LABELS[subject]}`}
                    >
                      <Plus aria-hidden />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {fieldErrors.subjects && <p className="mt-2 text-xs text-danger">{fieldErrors.subjects}</p>}
      </Card>

      <Card className="grid gap-4 p-5 sm:grid-cols-2">
        <Field label="Questões feitas" htmlFor="questionsDone" error={fieldErrors.questionsDone}>
          <Input
            id="questionsDone"
            type="number"
            inputMode="numeric"
            min={0}
            max={1000}
            value={form.questionsDone}
            onChange={(e) => setForm((f) => ({ ...f, questionsDone: Number(e.target.value) }))}
          />
        </Field>
        <Field
          label="Questões certas"
          htmlFor="questionsCorrect"
          error={fieldErrors.questionsCorrect}
        >
          <Input
            id="questionsCorrect"
            type="number"
            inputMode="numeric"
            min={0}
            max={form.questionsDone}
            value={form.questionsCorrect}
            aria-invalid={Boolean(fieldErrors.questionsCorrect)}
            onChange={(e) => setForm((f) => ({ ...f, questionsCorrect: Number(e.target.value) }))}
          />
        </Field>
      </Card>

      <Card className="space-y-4 p-5">
        <fieldset>
          <legend className="mb-3 font-semibold">Como foi o seu dia?</legend>
          <div className="grid grid-cols-5 gap-2" role="radiogroup">
            {([1, 2, 3, 4, 5] as const).map((value) => {
              const Icon = MOOD_ICONS[value];
              const active = form.mood === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setForm((f) => ({ ...f, mood: value }))}
                  className={cn(
                    "flex flex-col items-center gap-1.5 rounded-lg border py-3 text-xs font-medium transition-colors",
                    active
                      ? "border-primary bg-accent text-accent-foreground"
                      : "text-muted-foreground hover:bg-muted",
                  )}
                >
                  <Icon className="size-6" aria-hidden />
                  {MOOD_LABELS[value]}
                </button>
              );
            })}
          </div>
          {fieldErrors.mood && (
            <p className="mt-2 text-xs text-danger" role="alert">
              {fieldErrors.mood}
            </p>
          )}
        </fieldset>
        <Field label="Quer contar algo? (opcional)" htmlFor="note" hint={`${form.note.length}/280`}>
          <Textarea
            id="note"
            maxLength={280}
            rows={2}
            placeholder="Ex.: travei em estequiometria, mas a redação fluiu."
            value={form.note}
            onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
          />
        </Field>
      </Card>

      {error && <FormMessage tone="error">{error}</FormMessage>}
      <Button type="submit" size="lg" className="w-full sm:w-auto" loading={pending}>
        {isEdit ? "Atualizar check-in" : "Salvar check-in"}
      </Button>
    </form>
  );
}
