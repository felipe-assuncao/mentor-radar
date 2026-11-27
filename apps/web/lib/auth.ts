import "server-only";
import { expo } from "@better-auth/expo";
import { todayISO } from "@mentor-radar/core";
import { getDb, schema } from "@mentor-radar/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { env } from "./env";

const isProduction = env.NODE_ENV === "production";
// Durante o `next build` (inclusive dentro do Docker) não existe segredo real, e nenhuma sessão é criada.
const isBuild = process.env.NEXT_PHASE === "phase-production-build";

export const auth = betterAuth({
  appName: "Mentor Radar",
  baseURL: env.BETTER_AUTH_URL,
  // Em desenvolvimento usamos um segredo fixo para facilitar; em produção ele é obrigatório
  // (vem do Secret do Kubernetes) e a aplicação se recusa a subir sem ele.
  secret:
    env.BETTER_AUTH_SECRET ??
    (isProduction && !isBuild ? undefined : "dev-only-secret-mentor-radar-0123456789"),
  database: drizzleAdapter(getDb(), {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    autoSignIn: true,
  },
  user: {
    additionalFields: {
      // O papel nunca vem do cliente (input: false): todo cadastro público é de aluno.
      role: { type: "string", required: false, defaultValue: "student", input: false },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    cookieCache: { enabled: true, maxAge: 60 * 5 },
  },
  // Origens do app mobile: o build próprio usa o esquema `mentorradar://`; o Expo Go usa `exp://`.
  // O demo público (NEXT_PUBLIC_DEMO_MODE) aceita o Expo Go para o app rodar no celular contra ele.
  // Navegadores nunca enviam essas origens, então isso não abre brecha de CSRF para sites.
  trustedOrigins: [
    "mentorradar://",
    ...(!isProduction || env.NEXT_PUBLIC_DEMO_MODE ? ["exp://", "exps://"] : []),
    ...(isProduction ? [] : ["http://localhost:8081"]),
  ],
  rateLimit: { enabled: isProduction, window: 60, max: 100 },
  databaseHooks: {
    user: {
      create: {
        after: async (created) => {
          const role = (created as { role?: string }).role ?? "student";
          if (role !== "student") return;
          await getDb()
            .insert(schema.students)
            .values({ userId: created.id, enrolledAt: todayISO(env.TZ_OPERATION) })
            .onConflictDoNothing();
        },
      },
    },
  },
  plugins: [expo(), nextCookies()],
});

export type AuthSession = typeof auth.$Infer.Session;
