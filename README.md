# Mentor Radar

[![CI](https://github.com/felipe-assuncao/mentor-radar/actions/workflows/ci.yml/badge.svg)](https://github.com/felipe-assuncao/mentor-radar/actions/workflows/ci.yml)
[![Demo](https://img.shields.io/badge/demo-mentor--radar.vercel.app-007e71)](https://mentor-radar.vercel.app)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Acessibilidade](https://img.shields.io/badge/acessibilidade-WCAG%202.1%20AA-007e71)

> Acompanhamento inteligente de mentoria para ENEM e vestibulares: **radar de risco de desistência**, **briefing pré-mentoria com IA** e **planos semanais que se adaptam aos pontos fracos** — na web para mentores e coordenação, e no celular para o aluno.

**Projeto independente de portfólio, apresentado como proposta.** Não usa marca, logo nem dados reais de nenhuma empresa. Todos os dados são fictícios e gerados pelo seed.

![Briefing pré-mentoria](docs/screenshots/03-mentor-briefing.png)

---

## 1. O problema

Mentoria individual funciona porque o mentor conhece a história de cada aluno. Mas um mentor com dezenas de alunos não consegue lembrar o contexto de todos antes de cada encontro, e os sinais de que alguém vai desistir aparecem antes da desistência: o aluno para de registrar o estudo, as notas de uma área caem, o humor piora. Quando alguém percebe, muitas vezes já é tarde. Ao mesmo tempo, o plano de estudos semanal é montado à mão e a coordenação não tem uma visão consolidada da operação.

Para uma empresa de mentoria que quer **crescer para outros estados**, o desafio é escalar sem perder o olhar individual, que é justamente o que faz o produto funcionar.

## A solução

| Perfil                       | O que ganha                                                                                                                                                                                                                                                 |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Aluno** (app mobile + web) | Check-in diário em menos de 30 s (funciona offline), lembrete diário no celular, plano da semana com checklist, registro de simulados, gráfico de evolução, sequência de dias e heatmap de constância.                                                      |
| **Mentor** (web)             | **Radar** da carteira ordenado por risco (0–100) com o motivo em português; **briefing de 1 página gerado por IA** em streaming antes de cada encontro; registro do encontro com tarefas extraídas das anotações; aprovação do plano semanal gerado por IA. |
| **Coordenação** (web)        | Painel da operação: % em risco, carga por mentor, alunos sem encontro há mais de 14 dias, evolução por área e redistribuição de alunos.                                                                                                                     |

---

## 2. Demo

- **Link:** **https://mentor-radar.vercel.app** (Vercel + Postgres no Neon, dados fictícios). As funções da Vercel rodam em São Paulo (`gru1`), na mesma região do banco: cada consulta leva poucos milissegundos em vez de ~110 ms indo e voltando dos EUA.
- **Dados sempre "de hoje":** um workflow do GitHub Actions roda o seed todo dia de madrugada (03:17, Brasília), então o radar nunca mostra um demo parado no tempo.
- **No celular:** o mesmo link funciona no navegador e pode ser **instalado na tela inicial** (Android: menu → _Instalar app_; iPhone: _Compartilhar → Adicionar à Tela de Início_). Abre em tela cheia, como um app.
- **Contas demo:** na tela de login, clique em **Entrar como Aluno / Mentor / Coordenação**. Não precisa de cadastro.

  | Perfil      | E-mail                            | Senha               |
  | ----------- | --------------------------------- | ------------------- |
  | Aluno       | `aluno@mentorradar.example`       | `mentor-radar-demo` |
  | Mentor      | `mentor@mentorradar.example`      | `mentor-radar-demo` |
  | Coordenação | `coordenacao@mentorradar.example` | `mentor-radar-demo` |

- **App mobile no celular:** instale o **Expo Go** (compatível com o SDK 58) e escaneie o QR code de um destes comandos:
  - usando a API do demo, sem precisar rodar nada além do Metro: `EXPO_PUBLIC_API_URL=https://mentor-radar.vercel.app pnpm dev:mobile`
  - usando a API local (`pnpm dev`, celular no mesmo Wi-Fi): `pnpm dev:mobile`. A URL da API é detectada automaticamente.
  - No iPhone, o Expo Go só abre projetos com a **mesma conta Expo** logada no app e no computador (`npx expo login`). Em redes que bloqueiam o celular, acrescente `-- --tunnel`.

## 3. Telas

| Radar do mentor                                | Início do aluno                                |
| ---------------------------------------------- | ---------------------------------------------- |
| ![Radar](docs/screenshots/02-mentor-radar.png) | ![Aluno](docs/screenshots/04-aluno-inicio.png) |

| Check-in                                           | Coordenação                                         |
| -------------------------------------------------- | --------------------------------------------------- |
| ![Check-in](docs/screenshots/05-aluno-checkin.png) | ![Coordenação](docs/screenshots/06-coordenacao.png) |

| Página inicial                              | Celular (tema escuro)                                                  |
| ------------------------------------------- | ---------------------------------------------------------------------- |
| ![Landing](docs/screenshots/01-landing.png) | <img src="docs/screenshots/07-aluno-celular-escuro.png" width="260" /> |

> As imagens são geradas automaticamente com dados do seed: `SCREENSHOTS=1 pnpm --filter @mentor-radar/web exec playwright test screenshots --project=chromium`.

---

## 4. Arquitetura

```mermaid
flowchart LR
  subgraph Clientes
    M["📱 App do aluno<br/>React Native · Expo"]
    W["💻 Web<br/>React · Next.js"]
  end

  subgraph K8s["☸️ Cluster Kubernetes"]
    I["Ingress (nginx)"]
    subgraph D["Deployment mentor-radar-web"]
      P1["Pod Next.js<br/>API v1 + web"]
      P2["Pod Next.js"]
      P3["… até 10 pods"]
    end
    H["HorizontalPodAutoscaler<br/>CPU > 70% → mais pods"]
    J["Job de migration"]
  end

  DB[("PostgreSQL")]
  AI["API do Claude<br/>claude-sonnet-5-5"]

  M -- "REST /api/v1 + cookie de sessão" --> I
  W -- "HTTPS" --> I
  I --> P1 & P2 & P3
  H -. escala .-> D
  P1 & P2 & P3 --> DB
  P1 & P2 & P3 -- "briefing, plano, tarefas<br/>(só o servidor chama)" --> AI
  J --> DB
```

```
mentor-radar/
├── apps/
│   ├── web/        Next.js 16: front-end web E back-end (API REST v1, Server Actions, auth)
│   └── mobile/     Expo (React Native): app do aluno
├── packages/
│   ├── core/       Regras de negócio puras: score de risco, evolução, plano por regras
│   ├── shared/     Schemas Zod + tipos da API (contrato único entre servidor, web e mobile)
│   └── db/         Schema Drizzle, migrations SQL, seed e cliente (Postgres ou PGlite)
├── infra/
│   ├── k8s/        Kustomize: base + overlays dev (kind) e prod
│   ├── kind/       Cluster local com 3 nós
│   └── scripts/    k8s-up, k8s-down, load-test
├── Dockerfile      Multi-stage: runner (web) e migrator (Job)
└── docs/           Screenshots (gerados pelo Playwright)
```

**Stack:** TypeScript strict em tudo · Next.js 16 (App Router) · React 19 · React Native 0.88 + Expo SDK 58 · PostgreSQL + Drizzle ORM · Better Auth · Zod 4 · Tailwind CSS 4 + componentes no padrão shadcn/ui · NativeWind · TanStack Query · Recharts · API do Claude · Vitest · Playwright · Jest + React Native Testing Library · Docker · Kubernetes (Kustomize, HPA) · GitHub Actions.

---

## 5. Como o score de risco funciona

Módulo puro em [`packages/core/src/risk`](packages/core/src/risk), **sem banco, sem framework e sem IA**. Recebe o histórico do aluno e devolve `{ score, level, reasons[] }`. Cada fator gera uma intensidade de 0 a 1, que é multiplicada pelo peso. Os pesos são configuráveis e normalizados para 0–100.

| Fator                                                          | Peso | Começa a pontuar | Pontuação máxima | Exemplo de motivo                                                   |
| -------------------------------------------------------------- | ---: | ---------------- | ---------------- | ------------------------------------------------------------------- |
| Dias sem check-in                                              |   30 | 2 dias           | 7 dias           | "Sem check-in há 5 dias"                                            |
| Queda no tempo de estudo (média 7d × 28d)                      |   20 | queda de 15%     | queda de 60%     | "Tempo de estudo caiu 45% (1h10/dia na semana vs. 2h08/dia no mês)" |
| Tendência dos simulados (regressão linear por área, últimos 4) |   20 | queda de 20 pts  | queda de 100 pts | "Natureza caiu 60 pontos nos últimos 3 simulados"                   |
| Humor médio (7 dias, mín. 2 check-ins)                         |   15 | abaixo de 3,5    | 1,5 ou menos     | "Humor médio 1,8 nos últimos 7 dias"                                |
| Plano da semana (só tarefas já vencidas)                       |   10 | abaixo de 80%    | 20% ou menos     | "Só 35% das tarefas do plano da semana concluídas"                  |
| Tempo sem encontro com o mentor                                |    5 | 14 dias          | 28 dias          | "Último encontro com o mentor há 21 dias"                           |

**Níveis:** 0–29 🟢 Estável · 30–59 🟡 Atenção · 60–100 🔴 Em risco.

Casos de borda cobertos por testes: aluno recém-matriculado (2 dias de carência), um único simulado, menos de 14 dias de histórico, check-ins fora de ordem ou com data futura, pesos customizados, pesos zerados. São 65 testes no `core`, incluindo a estimativa TRI.

### Simulados: acertos ou nota TRI

O aluno registra cada simulado de um de dois jeitos:

- **Por acertos** (padrão): quantas das 45 questões acertou em cada área. A nota de cada área vira uma **estimativa TRI**, mostrada com uma faixa provável.
- **Nota TRI:** quando o simulado já traz a nota calculada com os parâmetros reais das questões, ela é registrada direto e tem prioridade.

A estimativa ([`packages/core/src/tri.ts`](packages/core/src/tri.ts)) usa o mesmo modelo da TRI do ENEM, o logístico de 3 parâmetros. Sem os parâmetros reais das questões, cada área é modelada como uma prova de 45 itens com discriminação, dificuldade e chute típicos, **calibrados para reproduzir as curvas públicas aproximadas de nota média por número de acertos** (erro médio de 3 a 8 pontos). A nota sai do **EAP por escore somado** (recursão de Lord-Wingersky com priori normal), na escala do ENEM (500 + 100θ), e a faixa é ± 1 desvio-padrão a posteriori. Ela é mais larga perto do chute (~9 acertos), justamente onde o mesmo número de acertos pode significar coisas diferentes.

Por que não dá para ser exato: na TRI, a nota depende de **quais** questões o aluno acertou. Acertar as difíceis e errar as fáceis é sinal de chute e vale menos. Por isso a interface fala em "estimativa" e mostra a faixa, e o briefing da IA é instruído a não tratar variações pequenas de notas estimadas como tendência.

## 6. Como a IA é usada (e por que o score não é feito pela IA)

| Uso                       | Como                                                                                                                                                                                                                                                                   |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Briefing pré-mentoria** | O modelo recebe um resumo compacto do aluno (sem e-mail nem identificadores) e o score já calculado. A resposta é transmitida em **streaming**, com títulos fixos em Markdown. No fim, o texto é convertido em objeto e **validado com Zod** antes de entrar no cache. |
| **Plano semanal**         | **Saída estruturada** (`messages.parse` + `zodOutputFormat`) validada pelo mesmo schema do plano por regras. O mentor revisa e aprova antes de o aluno ver.                                                                                                            |
| **Tarefas do encontro**   | As anotações livres viram itens de ação estruturados (responsável e prazo).                                                                                                                                                                                            |

**Por que o score é feito por regras:** ele precisa ser **auditável** (o mentor vê exatamente por que o aluno está vermelho), **determinístico** (mesma entrada, mesma saída, testável), **instantâneo** (o radar calcula dezenas de alunos por requisição) e **gratuito**. A IA entra onde agrega mais: transformar dados em linguagem e em sugestões.

**Controle de custo:**

- O briefing fica em **cache por hash do contexto**: se nada mudou desde a última geração, ele volta na hora, sem chamar a API.
- Há **rate limit** por usuário nas rotas de IA (padrão: 10 por minuto).
- A chave fica **só no servidor**, nunca no navegador nem no app.
- **Modo demo:** sem `ANTHROPIC_API_KEY`, briefing, plano e tarefas são gerados por regras a partir dos dados reais do aluno. A demonstração nunca quebra e não tem custo.
- Se a IA falhar ou estourar o tempo, o sistema cai automaticamente para o gerador por regras.

---

## 7. Rodando localmente

Pré-requisitos: **Node 22+** (recomendado 24) e **pnpm 12** (`corepack enable`).

**Com Docker (Postgres em container), em 5 comandos:**

```bash
pnpm install
```

```bash
cp .env.example .env
```

```bash
docker compose up -d postgres
```

```bash
pnpm db:seed
```

```bash
pnpm dev
```

Abra http://localhost:3000 e clique em **Entrar como Mentor**.

**Sem Docker:** no `.env`, troque `DATABASE_URL` por `pglite:.data/pglite`. Isso usa o PostgreSQL real compilado para WebAssembly, gravado num arquivo local. Os comandos são os mesmos, sem o `docker compose`. Pare o servidor antes de rodar o seed de novo, porque o PGlite aceita um processo por vez.

> O seed gera 90 dias de histórico **terminando no dia em que roda**. Rode `pnpm db:seed` de novo antes de apresentar, para os dados ficarem "frescos".

**Tudo em containers:** `docker compose --profile app up --build` (migrations, seed e app).

**No Kubernetes local (kind):**

```bash
pnpm k8s:up
```

O script cria um cluster de 3 nós, instala ingress-nginx e metrics-server, constrói as imagens, aplica o overlay `dev` (com Postgres no cluster), roda as migrations e o seed e publica a aplicação em http://localhost. Para ver o autoscaling:

```bash
pnpm k8s:load
```

Em outro terminal, acompanhe com `kubectl -n mentor-radar get hpa,pods -w`. Para derrubar tudo: `pnpm k8s:down`.

### Scripts

| Comando                                                    | O que faz                                                         |
| ---------------------------------------------------------- | ----------------------------------------------------------------- |
| `pnpm dev` / `pnpm dev:mobile`                             | Web + API em http://localhost:3000 / Metro do app mobile          |
| `pnpm check`                                               | Lint + typecheck + todos os testes unitários e de integração      |
| `pnpm test:e2e`                                            | Playwright (requer `pnpm --filter @mentor-radar/web build` antes) |
| `pnpm db:generate` / `db:migrate` / `db:seed` / `db:reset` | Banco de dados                                                    |
| `pnpm k8s:up` / `k8s:load` / `k8s:down`                    | Kubernetes local                                                  |

### Testes

| Camada            | Ferramenta       | O que cobre                                                                                                                                                                                                        |
| ----------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/core`   | Vitest (65)      | Score de risco (fatores, bordas, pesos), estimativa TRI por acertos, evolução, plano por regras                                                                                                                    |
| `packages/shared` | Vitest (10)      | Validações dos contratos                                                                                                                                                                                           |
| `packages/db`     | Vitest (12)      | Seed e constraints do banco (humor 1–5, acertos ≤ questões, 1 check-in por dia, notas 0–1000, acertos do simulado 0–45) e a conexão TLS com o Postgres                                                             |
| `apps/web`        | Vitest (35)      | **Autorização** (aluno × mentor × coordenação), idempotência do check-in, fluxo do plano, cache do briefing, modo demo, rate limit. Tudo em PostgreSQL real em memória (PGlite).                                   |
| `apps/mobile`     | Jest + RNTL (15) | Fila offline, formulário de check-in, lembrete                                                                                                                                                                     |
| E2E               | Playwright (21)  | Check-in e simulados do aluno (desktop e celular), briefing + plano + encontro do mentor, redistribuição pela coordenação, barreiras de acesso, **acessibilidade WCAG 2.1 AA (axe-core) nos temas claro e escuro** |

O CI (GitHub Actions) roda lint, typecheck, testes, build, E2E e a validação dos manifestos Kubernetes (`kustomize` + `kubeconform`). No merge na `main`, publica as imagens no GitHub Container Registry.

---

## 8. Próximos passos

- **Lembrete pelo WhatsApp** para quem não abre o app há 2 dias, com o motivo do risco como gatilho.
- **TRI pelo padrão de resposta:** com um banco de questões calibrado (parâmetros a, b e c reais), trocar a estimativa por total de acertos pela nota calculada a partir de quais questões o aluno acertou.
- **A/B de intervenções do mentor:** medir quais ações reduzem o risco mais rápido (ex.: ligação × mensagem × ajuste de plano).
- **Snapshot diário de risco** em tabela (job agendado), para histórico de risco e radar instantâneo em carteiras muito grandes.
- **Observabilidade:** métricas da aplicação no Prometheus/Grafana (latência da API, tempo de geração do briefing, custo de IA por mentor) e HPA por métricas customizadas.
- **Push remoto** (Expo Push API) para avisos do mentor, além do lembrete local.
