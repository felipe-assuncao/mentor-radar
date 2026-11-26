"use client";

import { RefreshCw, Sparkles } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  FormMessage,
} from "@/components/ui/primitives";
import { Markdown } from "./markdown";

type Source = "ai" | "cache" | "demo";

const SOURCE_LABEL: Record<Source, string> = {
  ai: "Gerado pela IA",
  cache: "Em cache · dados sem mudança",
  demo: "Modo demo · gerado a partir dos dados",
};

/** Botão "Preparar encontro": lê o briefing em streaming e mostra enquanto é escrito. */
export function BriefingPanel({
  studentId,
  studentName,
}: {
  studentId: string;
  studentName: string;
}) {
  const [text, setText] = useState("");
  const [status, setStatus] = useState<"idle" | "streaming" | "done" | "error">("idle");
  const [source, setSource] = useState<Source | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const generate = async (force = false) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setText("");
    setError(null);
    setStatus("streaming");
    const started = performance.now();
    try {
      const response = await fetch(
        `/api/v1/students/${studentId}/briefing${force ? "?force=1" : ""}`,
        {
          method: "POST",
          signal: controller.signal,
        },
      );
      if (!response.ok || !response.body) {
        const body = (await response.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        throw new Error(body?.error?.message ?? "Não foi possível gerar o briefing.");
      }
      setSource((response.headers.get("X-Briefing-Source") as Source | null) ?? null);
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        setText((current) => current + decoder.decode(value, { stream: true }));
      }
      setElapsed(Math.round((performance.now() - started) / 100) / 10);
      setStatus("done");
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      setError((err as Error).message);
      setStatus("error");
    }
  };

  return (
    <Card className="overflow-hidden border-primary/30">
      <CardHeader className="flex-row items-start justify-between gap-4 bg-accent/40">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="size-4 text-primary" aria-hidden /> Briefing pré-mentoria
          </CardTitle>
          <CardDescription>
            Resumo de 1 página para ler antes de falar com {studentName.split(" ")[0]}.
          </CardDescription>
        </div>
        {status === "idle" ? (
          <Button onClick={() => generate()} data-testid="prepare-meeting">
            <Sparkles aria-hidden /> Preparar encontro
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            onClick={() => generate(true)}
            disabled={status === "streaming"}
            aria-label="Gerar o briefing novamente"
          >
            <RefreshCw
              className={status === "streaming" ? "animate-spin" : undefined}
              aria-hidden
            />{" "}
            Gerar de novo
          </Button>
        )}
      </CardHeader>
      {status !== "idle" && (
        <CardContent className="pt-5" aria-live="polite" aria-busy={status === "streaming"}>
          {error ? (
            <FormMessage tone="error">{error}</FormMessage>
          ) : text ? (
            <div
              className={status === "streaming" ? "streaming-caret" : undefined}
              data-testid="briefing-content"
            >
              <Markdown text={text} />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Analisando check-ins, simulados e encontros…
            </p>
          )}
          {status === "done" && source && (
            <div className="mt-5 flex flex-wrap items-center gap-2 border-t pt-4 text-xs text-muted-foreground">
              <Badge tone={source === "ai" ? "primary" : "neutral"}>{SOURCE_LABEL[source]}</Badge>
              {elapsed !== null && <span>pronto em {elapsed.toString().replace(".", ",")}s</span>}
              <span>· o score de risco vem de regras, não da IA</span>
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}
