import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { aiEnabled, env } from "../env";

let client: Anthropic | null = null;

/** Cliente da API do Claude. Só existe no servidor — a chave nunca chega ao navegador nem ao app. */
export function getAnthropic(): Anthropic | null {
  if (!aiEnabled) return null;
  client ??= new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 2, timeout: 60_000 });
  return client;
}

export const AI_MODEL = env.ANTHROPIC_MODEL;
