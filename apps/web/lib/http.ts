import "server-only";
import type { ApiError, Role } from "@mentor-radar/shared";
import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import {
  AppError,
  ForbiddenError,
  RateLimitError,
  UnauthorizedError,
  ValidationError,
} from "./errors";
import { logger } from "./logger";
import type { ServiceContext } from "./services/context";
import { actorFromHeaders, contextFor } from "./session";

export function toValidationError(error: z.ZodError): ValidationError {
  return new ValidationError(
    "Dados inválidos",
    error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
  );
}

export function errorResponse(error: unknown): NextResponse<ApiError> {
  if (error instanceof AppError) {
    const body: ApiError = { error: { code: error.code, message: error.message } };
    if (error instanceof ValidationError) body.error.issues = error.issues;
    const headers: HeadersInit =
      error instanceof RateLimitError ? { "Retry-After": String(error.retryAfterSeconds) } : {};
    return NextResponse.json(body, { status: error.status, headers });
  }
  logger.error({ err: error }, "erro inesperado na API");
  return NextResponse.json(
    { error: { code: "internal_error", message: "Erro inesperado. Tente novamente." } },
    { status: 500 },
  );
}

export async function parseJson<S extends z.ZodType>(
  req: NextRequest,
  schema: S,
): Promise<z.infer<S>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new ValidationError("Corpo da requisição precisa ser JSON");
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw toValidationError(parsed.error);
  return parsed.data;
}

interface HandlerArgs<P> {
  req: NextRequest;
  ctx: ServiceContext;
  params: P;
}

/**
 * Envolve um Route Handler da API v1: autentica (cookie na web, cookie do Expo no mobile),
 * checa o papel, executa o serviço e traduz erros de domínio para JSON com o status certo.
 */
export function apiRoute<P extends Record<string, string> = Record<string, never>>(
  handler: (args: HandlerArgs<P>) => Promise<unknown>,
  options: { roles?: Role[] } = {},
) {
  return async (req: NextRequest, context: { params: Promise<P> }): Promise<Response> => {
    const started = Date.now();
    try {
      const actor = await actorFromHeaders(req.headers);
      if (!actor) throw new UnauthorizedError();
      if (options.roles && !options.roles.includes(actor.role)) throw new ForbiddenError();
      const result = await handler({ req, ctx: contextFor(actor), params: await context.params });
      if (result instanceof Response) return result;
      return NextResponse.json(result ?? { ok: true });
    } catch (error) {
      return errorResponse(error);
    } finally {
      logger.debug(
        { method: req.method, path: req.nextUrl.pathname, ms: Date.now() - started },
        "api",
      );
    }
  };
}
