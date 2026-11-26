import { Fragment, type ReactNode } from "react";

/**
 * Renderizador mínimo de Markdown para o briefing (títulos, listas, parágrafos, **negrito**, _itálico_).
 * Gera elementos React — nada de HTML injetado, então é seguro mesmo com texto vindo da IA.
 */
function inline(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|_[^_]+_)/g).filter(Boolean);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**"))
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("_") && part.endsWith("_") && part.length > 2)
      return <em key={i}>{part.slice(1, -1)}</em>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

export function Markdown({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  const lines = text.split("\n");
  let list: { ordered: boolean; items: string[] } | null = null;

  const flushList = () => {
    if (!list) return;
    const Tag = list.ordered ? "ol" : "ul";
    blocks.push(
      <Tag
        key={`l-${blocks.length}`}
        className={list.ordered ? "list-decimal space-y-1.5 pl-5" : "list-disc space-y-1.5 pl-5"}
      >
        {list.items.map((item, i) => (
          <li key={i} className="pl-1 marker:text-muted-foreground">
            {inline(item)}
          </li>
        ))}
      </Tag>,
    );
    list = null;
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    const heading = /^#{1,4}\s+(.*)$/.exec(line);
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
    const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line);

    if (heading) {
      flushList();
      blocks.push(
        <h3
          key={`h-${blocks.length}`}
          className="mt-5 mb-2 text-xs font-semibold tracking-wide text-primary uppercase first:mt-0"
        >
          {heading[1]}
        </h3>,
      );
    } else if (bullet || numbered) {
      const ordered = Boolean(numbered);
      if (list && list.ordered !== ordered) flushList();
      list ??= { ordered, items: [] };
      list.items.push((bullet ?? numbered)![1] ?? "");
    } else if (/^---+$/.test(line)) {
      flushList();
      blocks.push(<hr key={`hr-${blocks.length}`} className="my-4" />);
    } else if (line.trim()) {
      flushList();
      blocks.push(
        <p key={`p-${blocks.length}`} className="leading-relaxed">
          {inline(line)}
        </p>,
      );
    } else {
      flushList();
    }
  }
  flushList();
  return <div className="space-y-2 text-sm">{blocks}</div>;
}
