import "server-only";
import { todayISO } from "@mentor-radar/core";
import { getDb } from "@mentor-radar/db";
import { ROLES, type Role } from "@mentor-radar/shared";
import type { Route } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth";
import { env } from "./env";
import type { Actor, ServiceContext } from "./services/context";

export const HOME_BY_ROLE: Record<Role, Route> = {
  student: "/aluno",
  mentor: "/mentor",
  admin: "/coordenacao",
};

function toActor(session: Awaited<ReturnType<typeof auth.api.getSession>>): Actor | null {
  if (!session) return null;
  const role = (session.user as { role?: string }).role;
  return {
    userId: session.user.id,
    role: ROLES.includes(role as Role) ? (role as Role) : "student",
    name: session.user.name,
    email: session.user.email,
  };
}

/** Sessão atual (deduplicada por requisição). */
export const getActor = cache(async (): Promise<Actor | null> => {
  return toActor(await auth.api.getSession({ headers: await headers() }));
});

export async function actorFromHeaders(requestHeaders: Headers): Promise<Actor | null> {
  return toActor(await auth.api.getSession({ headers: requestHeaders }));
}

/** Exige login (e, opcionalmente, um papel). Quem não tem acesso volta para a própria área. */
export async function requireActor(...roles: Role[]): Promise<Actor> {
  const actor = await getActor();
  if (!actor) redirect("/login");
  if (roles.length && !roles.includes(actor.role)) redirect(HOME_BY_ROLE[actor.role]);
  return actor;
}

export function contextFor(actor: Actor): ServiceContext {
  return { db: getDb(), actor, today: todayISO(env.TZ_OPERATION) };
}

export async function requireContext(...roles: Role[]): Promise<ServiceContext> {
  return contextFor(await requireActor(...roles));
}
