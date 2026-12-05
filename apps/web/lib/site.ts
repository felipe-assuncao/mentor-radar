import "server-only";
import { env } from "./env";

/**
 * Endereço público do site, usado nas URLs absolutas da prévia do link (Open Graph) e no robots.txt.
 * Na Vercel vem do domínio de produção do projeto; fora dela, do BETTER_AUTH_URL.
 */
const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const siteUrl = new URL(productionHost ? `https://${productionHost}` : env.BETTER_AUTH_URL);
