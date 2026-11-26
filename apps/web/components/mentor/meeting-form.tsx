"use client";

import { addDays } from "@mentor-radar/core";
import { Plus, Trash2, WandSparkles } from "lucide-react";
import { useState, useTransition } from "react";
import { extractActionsAction, saveMeetingAction } from "@/app/actions/mentor";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input, Select, Textarea } from "@/components/ui/primitives";

interface TaskDraft {
  key: number;
  title: string;
  owner: "student" | "mentor";
  dueDate: string;
}

let nextKey = 1;

export function MeetingForm({ studentId, today }: { studentId: string; today: string }) {
  const [notes, setNotes] = useState("");
  const [tasks, setTasks] = useState<TaskDraft[]>([]);
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<"extract" | "save" | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "error" | "success"; text: string } | null>(
    null,
  );

  const extract = () => {
    setBusy("extract");
    setFeedback(null);
    startTransition(async () => {
      const result = await extractActionsAction(notes);
      setBusy(null);
      if (!result.ok) {
        setFeedback({ tone: "error", text: result.error });
        return;
      }
      const extracted = result.data.tasks.map((t) => ({
        key: nextKey++,
        title: t.title,
        owner: t.owner,
        dueDate: addDays(today, t.dueInDays ?? 7),
      }));
      setTasks((current) => [...current, ...extracted]);
      setFeedback({
        tone: "success",
        text: extracted.length
          ? `${extracted.length} tarefa(s) extraída(s) ${result.data.source === "ai" ? "pela IA" : "automaticamente (modo demo)"}. Revise antes de salvar.`
          : "Nenhum compromisso concreto encontrado nas anotações.",
      });
    });
  };

  const save = () => {
    setBusy("save");
    setFeedback(null);
    startTransition(async () => {
      const result = await saveMeetingAction({
        studentId,
        notes,
        tasks: tasks
          .filter((t) => t.title.trim().length >= 3)
          .map(({ title, owner, dueDate }) => ({ title: title.trim(), owner, dueDate })),
      });
      setBusy(null);
      if (result.ok) {
        setNotes("");
        setTasks([]);
        setFeedback({
          tone: "success",
          text: "Encontro registrado. O risco do aluno já foi recalculado.",
        });
      } else {
        setFeedback({ tone: "error", text: result.error });
      }
    });
  };

  const update = (key: number, patch: Partial<TaskDraft>) =>
    setTasks((ts) => ts.map((t) => (t.key === key ? { ...t, ...patch } : t)));

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <Field
        label="Anotações do encontro"
        htmlFor="notes"
        hint="Escreva livremente. A IA transforma os combinados em tarefas."
      >
        <Textarea
          id="notes"
          rows={5}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Ex.: Conversamos sobre o último simulado. Combinamos: refazer as questões erradas de Química até amanhã e enviar a redação nova na sexta. Eu vou mandar uma lista de Física."
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={extract}
          disabled={notes.trim().length < 10 || pending}
          loading={busy === "extract"}
          data-testid="extract-actions"
        >
          <WandSparkles aria-hidden /> Extrair tarefas com IA
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() =>
            setTasks((ts) => [
              ...ts,
              { key: nextKey++, title: "", owner: "student", dueDate: addDays(today, 7) },
            ])
          }
        >
          <Plus aria-hidden /> Tarefa manual
        </Button>
      </div>

      {tasks.length > 0 && (
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-medium">Tarefas combinadas</legend>
          {tasks.map((task) => (
            <div
              key={task.key}
              className="grid grid-cols-[1fr_auto] gap-2 rounded-lg border p-2 sm:grid-cols-[1fr_130px_150px_auto]"
            >
              <Input
                aria-label="Tarefa"
                value={task.title}
                onChange={(e) => update(task.key, { title: e.target.value })}
                className="col-span-2 sm:col-span-1"
              />
              <Select
                aria-label="Responsável"
                value={task.owner}
                onChange={(e) => update(task.key, { owner: e.target.value as TaskDraft["owner"] })}
              >
                <option value="student">Aluno</option>
                <option value="mentor">Mentor</option>
              </Select>
              <Input
                aria-label="Prazo"
                type="date"
                value={task.dueDate}
                min={today}
                onChange={(e) => update(task.key, { dueDate: e.target.value })}
              />
              <button
                type="button"
                className="rounded-md px-2 text-muted-foreground hover:bg-danger-soft hover:text-danger"
                aria-label="Remover tarefa"
                onClick={() => setTasks((ts) => ts.filter((t) => t.key !== task.key))}
              >
                <Trash2 className="size-4" aria-hidden />
              </button>
            </div>
          ))}
        </fieldset>
      )}

      {feedback && <FormMessage tone={feedback.tone}>{feedback.text}</FormMessage>}
      <Button
        type="submit"
        disabled={notes.trim().length < 10 || pending}
        loading={busy === "save"}
      >
        Salvar encontro
      </Button>
    </form>
  );
}
