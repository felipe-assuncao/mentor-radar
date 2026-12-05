import { existsSync } from "node:fs";
import { join } from "node:path";
import type { NextConfig } from "next";

// O .env fica na raiz do monorepo (compartilhado com os scripts do banco).
const rootEnv = join(import.meta.dirname, "../../.env");
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const nextConfig: NextConfig = {
  // Gera um servidor Node mínimo em .next/standalone — é o que vai para a imagem Docker.
  output: "standalone",
  outputFileTracingRoot: join(import.meta.dirname, "../.."),
  transpilePackages: ["@mentor-radar/core", "@mentor-radar/shared", "@mentor-radar/db"],
  // PGlite carrega arquivos .wasm do próprio pacote; não deve ser empacotado.
  serverExternalPackages: ["@electric-sql/pglite", "pino"],
  poweredByHeader: false,
  typedRoutes: true,
  // No Docker o build roda numa VM com pouca memória: limitar os workers evita o OOM (SIGKILL).
  ...(process.env.NEXT_BUILD_CPUS && {
    experimental: { cpus: Number(process.env.NEXT_BUILD_CPUS) },
  }),
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          // CSP sem restringir scripts (o Next injeta scripts inline): bloqueia iframes de
          // terceiros, plugins, troca da <base> e formulários enviados para outros domínios.
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
