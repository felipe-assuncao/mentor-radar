# syntax=docker/dockerfile:1.7
#
# Imagem multi-stage do Mentor Radar.
#   docker build --target runner   -t mentor-radar-web .       → servidor Next.js (API + web)
#   docker build --target migrator -t mentor-radar-migrator .  → roda migrations/seed (Job do Kubernetes)

ARG NODE_VERSION=24-alpine

# ---------------------------------------------------------------- base
FROM node:${NODE_VERSION} AS base
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    NEXT_TELEMETRY_DISABLED=1 \
    TURBO_TELEMETRY_DISABLED=1 \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN apk add --no-cache libc6-compat && corepack enable
WORKDIR /repo

# ---------------------------------------------------------------- pruner
# `turbo prune` gera um "monorepo mínimo" só com o que o web e o db precisam
# (sem o app mobile e suas dependências de React Native).
FROM base AS pruner
COPY . .
RUN pnpm dlx turbo@2.11.13 prune @mentor-radar/web @mentor-radar/db --docker

# ---------------------------------------------------------------- builder
FROM base AS builder
# 1) Só os package.json + lockfile: esta camada fica em cache enquanto as dependências não mudam.
COPY --from=pruner /repo/out/json/ .
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile
# 2) O código-fonte. O `turbo prune` só copia os pacotes; o tsconfig compartilhado da raiz vem à parte.
COPY --from=pruner /repo/out/full/ .
COPY --from=pruner /repo/tsconfig.base.json ./
# Poucos workers no build: com um worker por CPU, a VM do Docker Desktop fica sem memória.
ENV NEXT_BUILD_CPUS=2
RUN pnpm --filter @mentor-radar/web build

# ---------------------------------------------------------------- migrator
# Usado pelo Job de migration (e pelo seed da demo). Roda os scripts TypeScript com tsx.
FROM builder AS migrator
WORKDIR /repo/packages/db
USER node
CMD ["node", "--import", "tsx", "scripts/migrate.ts"]

# ---------------------------------------------------------------- runner
# Imagem final: só o servidor standalone do Next (~75 MB de app), usuário sem privilégios.
FROM node:${NODE_VERSION} AS runner
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    NEXT_TELEMETRY_DISABLED=1

COPY --from=builder --chown=node:node /repo/apps/web/.next/standalone ./
COPY --from=builder --chown=node:node /repo/apps/web/.next/static ./apps/web/.next/static
# Ícones do app instalável (manifest); o modo standalone não copia a pasta public sozinho.
COPY --from=builder --chown=node:node /repo/apps/web/public ./apps/web/public

USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1

CMD ["node", "apps/web/server.js"]
