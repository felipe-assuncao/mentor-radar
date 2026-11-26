import "server-only";
import type { Role } from "@mentor-radar/shared";
import type { z } from "zod";
import { AppError, ValidationError } from "./errors";
import { logger } from "./logger";
import type { ServiceContext } from "./services/context";
import { contextFor, getActor } from "./session";

export type ActionResult<T = null> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

/** Executa uma Server Action com sessão, papel e tratamento de erro padronizados. */
export async function runAction<T>(
  roles: Role[],
  fn: (ctx: ServiceContext) => Promise<T>,
  successMessage?: string,
): Promise<ActionResult<T>> {
  try {
    const actor = await getActor();
    if (!actor) return { ok: false, error: "Sua sessão expirou. Entre novamente." };
    if (roles.length && !roles.includes(actor.role))
      return { ok: false, error: "Você não tem acesso a esta ação." };
    const data = await fn(contextFor(actor));
    return { ok: true, data, message: successMessage };
  } catch (error) {
    if (error instanceof ValidationError) {
      return {
        ok: false,
        error: error.message,
        fieldErrors: Object.fromEntries(error.issues.map((i) => [i.path, i.message])),
      };
    }
    if (error instanceof AppError) return { ok: false, error: error.message };
    logger.error({ err: error }, "erro inesperado em server action");
    return { ok: false, error: "Algo deu errado. Tente novamente em instantes." };
  }
}

export function parseOrThrow<S extends z.ZodType>(schema: S, value: unknown): z.infer<S> {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new ValidationError(
      parsed.error.issues[0]?.message ?? "Dados inválidos",
      parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    );
  }
  return parsed.data;
}
