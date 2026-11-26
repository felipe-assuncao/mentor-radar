import "server-only";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  BETTER_AUTH_SECRET: z
    .string()
    .min(32, "BETTER_AUTH_SECRET precisa de pelo menos 32 caracteres")
    .optional(),
  BETTER_AUTH_URL: z.url().default("http://localhost:3000"),
  ANTHROPIC_API_KEY: z.string().optional(),
  ANTHROPIC_MODEL: z.string().default("claude-sonnet-5-5"),
  DEMO_PASSWORD: z.string().min(8).default("mentor-radar-demo"),
  NEXT_PUBLIC_DEMO_MODE: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
  AI_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(10),
  TZ_OPERATION: z.string().default("America/Fortaleza"),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  throw new Error(`Variáveis de ambiente inválidas:\n${z.prettifyError(parsed.error)}`);
}

export const env = parsed.data;

export const aiEnabled = Boolean(env.ANTHROPIC_API_KEY && env.ANTHROPIC_API_KEY.trim());
