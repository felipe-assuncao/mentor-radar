"use client";

import { Check } from "lucide-react";
import { useState, useTransition } from "react";
import { reassignAction } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/primitives";

export function ReassignControl({
  studentId,
  studentName,
  currentMentorId,
  mentors,
}: {
  studentId: string;
  studentName: string;
  currentMentorId: string | null;
  mentors: { id: string; name: string; load: number }[];
}) {
  const [selected, setSelected] = useState(currentMentorId ?? "");
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const changed = selected !== (currentMentorId ?? "") && selected !== "";

  const save = () =>
    startTransition(async () => {
      const result = await reassignAction(studentId, selected);
      setStatus(result.ok ? "saved" : "error");
      setError(result.ok ? null : result.error);
    });

  return (
    <div className="flex items-center gap-2">
      <Select
        aria-label={`Mentor de ${studentName}`}
        value={selected}
        onChange={(e) => {
          setSelected(e.target.value);
          setStatus("idle");
        }}
        className="h-9 min-w-44"
        data-testid="reassign-select"
      >
        <option value="" disabled>
          Escolher mentor…
        </option>
        {mentors.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name} ({m.load})
          </option>
        ))}
      </Select>
      <Button
        size="sm"
        onClick={save}
        disabled={!changed}
        loading={pending}
        data-testid="reassign-save"
      >
        Mover
      </Button>
      {status === "saved" && !changed && (
        <Check className="size-4 text-success" aria-label="Salvo" />
      )}
      {status === "error" && (
        <span role="alert" className="text-xs text-danger">
          {error}
        </span>
      )}
    </div>
  );
}
