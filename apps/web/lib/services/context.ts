import type { Role } from "@mentor-radar/shared";
import type { Database } from "@mentor-radar/db";

/** Quem está fazendo a requisição. Vem da sessão (cookie na web, token no mobile). */
export interface Actor {
  userId: string;
  role: Role;
  name: string;
  email: string;
}

/**
 * Tudo que um serviço precisa para rodar. `today` é injetado para que regras
 * dependentes de data (risco, plano da semana) sejam testáveis.
 */
export interface ServiceContext {
  db: Database;
  actor: Actor;
  today: string;
}
