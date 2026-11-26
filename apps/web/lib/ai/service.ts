import "server-only";
import { addDays, generateRulePlan } from "@mentor-radar/core";
import { schema } from "@mentor-radar/db";
import {
  actionItemsOutput,
  weeklyPlanDraft,
  type ActionItemsOutput,
  type Briefing,
} from "@mentor-radar/shared";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { and, eq } from "drizzle-orm";
import { logger } from "../logger";
import { requireRole } from "../services/access";
import type { ServiceContext } from "../services/context";
import type { PlanGenerator } from "../services/plans";
import { briefingToMarkdown, parseBriefingMarkdown } from "./briefing-format";
import { AI_MODEL, getAnthropic } from "./client";
import { buildStudentContext } from "./context";
import { demoActionItems, demoBriefing, textToStream } from "./demo";
import { ACTIONS_SYSTEM_PROMPT, actionsUserPrompt } from "./prompts/actions";
import { BRIEFING_SYSTEM_PROMPT, briefingUserPrompt } from "./prompts/briefing";
import { PLAN_SYSTEM_PROMPT, planUserPrompt } from "./prompts/plan";

const { briefings } = schema;

export type BriefingSource = "cache" | "ai" | "demo";

async function saveBriefing(
  ctx: ServiceContext,
  studentId: string,
  hash: string,
  briefing: Briefing,
  markdown: string,
  source: "ai" | "demo",
) {
  await ctx.db
    .insert(briefings)
    .values({ studentId, dataHash: hash, content: briefing, markdown, source })
    .onConflictDoUpdate({
      target: briefings.studentId,
      set: { dataHash: hash, content: briefing, markdown, source, createdAt: new Date() },
    });
}

/**
 * Briefing pré-mentoria em streaming.
 * 1. Monta o contexto do aluno e calcula o hash.
 * 2. Se já existe briefing com o mesmo hash (nada mudou), devolve o cache na hora — custo zero.
 * 3. Senão, gera com o Claude (streaming) ou, sem chave, com o gerador do modo demo.
 * 4. No fim, valida a estrutura com Zod e salva no cache.
 */
export async function createBriefingStream(
  ctx: ServiceContext,
  studentId: string,
  options: { force?: boolean } = {},
): Promise<{ stream: ReadableStream<Uint8Array>; source: BriefingSource }> {
  requireRole(ctx, "mentor", "admin");
  const context = await buildStudentContext(ctx, studentId);

  if (!options.force) {
    const [cached] = await ctx.db
      .select()
      .from(briefings)
      .where(and(eq(briefings.studentId, context.student.id), eq(briefings.dataHash, context.hash)))
      .limit(1);
    if (cached) return { stream: textToStream(cached.markdown), source: "cache" };
  }

  const anthropic = getAnthropic();
  const fallback = () => {
    const briefing = demoBriefing(context);
    return { briefing, markdown: briefingToMarkdown(briefing) };
  };

  if (!anthropic) {
    const { briefing, markdown } = fallback();
    await saveBriefing(ctx, context.student.id, context.hash, briefing, markdown, "demo");
    return { stream: textToStream(markdown, 8), source: "demo" };
  }

  const encoder = new TextEncoder();
  const started = Date.now();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let full = "";
      try {
        const response = anthropic.messages.stream({
          model: AI_MODEL,
          max_tokens: 1200,
          system: BRIEFING_SYSTEM_PROMPT,
          messages: [{ role: "user", content: briefingUserPrompt(context.text) }],
        });
        for await (const event of response) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            full += event.delta.text;
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        const final = await response.finalMessage();
        const parsed = parseBriefingMarkdown(full);
        if (parsed.ok) {
          await saveBriefing(ctx, context.student.id, context.hash, parsed.briefing, full, "ai");
        } else {
          logger.warn(
            { error: parsed.error },
            "briefing da IA fora do formato; não foi para o cache",
          );
        }
        logger.info(
          { studentId: context.student.id, ms: Date.now() - started, usage: final.usage },
          "briefing gerado pela IA",
        );
      } catch (error) {
        logger.error({ err: error }, "falha ao gerar briefing com IA; usando modo demo");
        const { markdown } = fallback();
        controller.enqueue(
          encoder.encode(
            full
              ? `\n\n---\n_A IA não respondeu a tempo. Versão automática:_\n\n${markdown}`
              : markdown,
          ),
        );
      } finally {
        controller.close();
      }
    },
  });
  return { stream, source: "ai" };
}

/** Gerador de plano semanal: IA com saída estruturada (validada por Zod) ou regras no modo demo. */
export function createPlanGenerator(ctx: ServiceContext): PlanGenerator {
  return async (input, student) => {
    const anthropic = getAnthropic();
    if (!anthropic) return { draft: generateRulePlan(input), source: "demo" };
    try {
      const context = await buildStudentContext(ctx, student.id);
      const message = await anthropic.messages.parse({
        model: AI_MODEL,
        max_tokens: 4000,
        system: PLAN_SYSTEM_PROMPT,
        messages: [{ role: "user", content: planUserPrompt(input, context.text) }],
        output_config: { format: zodOutputFormat(weeklyPlanDraft) },
      });
      const draft = weeklyPlanDraft.parse(message.parsed_output);
      const end = addDays(input.weekStart, 6);
      if (draft.items.some((i) => i.date < input.weekStart || i.date > end))
        throw new Error("datas fora da semana");
      return { draft, source: "ai" };
    } catch (error) {
      logger.error({ err: error }, "falha ao gerar plano com IA; usando regras");
      return { draft: generateRulePlan(input), source: "demo" };
    }
  };
}

/** Converte anotações do encontro em tarefas estruturadas. */
export async function extractActionItems(
  ctx: ServiceContext,
  notes: string,
): Promise<ActionItemsOutput & { source: "ai" | "demo" }> {
  requireRole(ctx, "mentor", "admin");
  const anthropic = getAnthropic();
  if (!anthropic) return { ...demoActionItems(notes), source: "demo" };
  try {
    const message = await anthropic.messages.parse({
      model: AI_MODEL,
      max_tokens: 1200,
      system: ACTIONS_SYSTEM_PROMPT,
      messages: [{ role: "user", content: actionsUserPrompt(notes) }],
      output_config: { format: zodOutputFormat(actionItemsOutput) },
    });
    return { ...actionItemsOutput.parse(message.parsed_output), source: "ai" };
  } catch (error) {
    logger.error({ err: error }, "falha ao extrair tarefas com IA; usando heurística");
    return { ...demoActionItems(notes), source: "demo" };
  }
}
