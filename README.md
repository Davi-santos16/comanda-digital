# Tavola — Comanda Digital

Sistema **SaaS multi-tenant** de comanda digital e gestão operacional para restaurantes, bares, hamburguerias e cafés — integrando **Painel Master**, **Painel Admin**, **Garçom**, **Cozinha (KDS)**, **Caixa**, **Impressão Térmica** e **Cardápio Digital via QR Code** em tempo real.

---

## Principais Funcionalidades

### Perfis e Módulos Operacionais
- **Multi-tenant & Autenticação:** 5 perfis (`MASTER`, `ADMIN`, `WAITER`, `KITCHEN`, `CASHIER`), isolamento por empresa (`companyId` / `slug`), login por e-mail/senha ou PIN de 4 dígitos, JWT, rate limiting e validação de sessão ativa.
- **Painel Master (`/admin/empresas`):** métricas globais da plataforma com KPIs e gráficos, gestão de empresas, planos (`FREE`, `STARTER`, `PRO`, `ENTERPRISE`), status de assinatura e limites.
- **Painel Admin (`/empresa/*`):** dashboard financeiro (ApexCharts), relatórios com exportação **CSV e PDF**, Central Operacional em tempo real, gestão de Categorias, Produtos (com adicionais `ProductAddon` e imagens no Cloudinary), Mesas com QR Code, Equipe e configurações do Cardápio Digital.
- **Garçom (`/garcom/*`):** mapa de mesas (`FREE`, `OCCUPIED`, `CLOSING`), abertura e acompanhamento de comandas, lançamento rápido de itens com adicionais e observações, transferência de mesa e solicitação de conta sincronizados via Socket.IO.
- **Cozinha / KDS (`/cozinha`):** fila em tempo real (`PENDING` → `PREPARING` → `READY` → `DELIVERED`), ações individuais e em lote, roteamento por categoria/produto (`sendToKitchen`), alerta sonoro, Screen Wake Lock e **impressão térmica automática** (`58mm`/`80mm`) via `<iframe>` oculto com fila sequencial, deduplicação por `itemIds` e guia de impressão silenciosa (`--kiosk-printing`).
- **Caixa (`/caixa`):** abertura e fechamento de caixa (`CashSession`), suprimento/sangria (`CashMovement`), taxa de serviço (10%), descontos por percentual/valor, pagamentos combinados (`PIX`, `CARD`, `CASH`), vendas de balcão e retirada (`COUNTER` / `TAKEOUT`), conferência de conta e comprovante térmico.
- **Cardápio Digital Público (`/cardapio/:slug`):** layout mobile-first com tema claro/escuro, busca de itens, modal de detalhes com simulador de adicionais e quantidade, horários de funcionamento, check-in por QR Code (`/cardapio/:slug/m/:qrToken`) com geofence opcional e sessão temporária (`sessionNonce`), além do acompanhamento de pedidos ao vivo (`/cardapio/:slug/minha-conta`).

---

## Tech Stack

| Camada | Tecnologias |
| --- | --- |
| **Monorepo** | npm Workspaces, Turborepo |
| **Frontend (`app/web`)** | React 18, TypeScript, Vite, MUI 5, Redux Toolkit, React Router 6, ApexCharts, Socket.IO Client, QRCode |
| **Backend (`app/api`)** | Node.js, Fastify 5, TypeScript, Prisma 7, Zod (`fastify-type-provider-zod`), Socket.IO, JWT, bcrypt, Swagger (`/docs`), Cloudinary |
| **Banco de Dados** | PostgreSQL 16 (via Docker Compose) |
| **Testes** | Vitest, `@vitest/coverage-v8`, Fastify `app.inject()`, React Testing Library, jsdom, Playwright (Mobile & Desktop E2E) |

---

## Estrutura do Projeto

```text
comanda-digital/
├── app/
│   ├── api/                 # Backend Fastify + Prisma + Socket.IO
│   │   ├── prisma/          # Schema, 14 migrations e seed
│   │   └── src/
│   │       ├── config/      # Env (Zod) e configurações de auth
│   │       ├── modules/     # auth, companies, categories, products, tables, tabs, orders, reports, public-menu
│   │       ├── shared/      # Prisma client, middlewares, erros, realtime (Socket.IO) e storage
│   │       └── test/        # Setup de testes da API
│   └── web/                 # Frontend React + Vite + MUI
│       └── src/
│           ├── views/       # master, admin, waiter, kitchen, cashier, public, authentication
│           ├── utils/       # axios, socket, thermalPrinter, tabOrigin, menuFormatting
│           └── test/        # Setup de testes do Frontend
├── e2e/                     # Testes ponta a ponta com Playwright (Mobile & Desktop)
├── docker-compose.yml       # PostgreSQL 16 local
├── playwright.config.ts     # Configuração dos projetos mobile-chromium e desktop-chromium
└── turbo.json               # Pipeline de tasks (dev, build, lint, test)
```

---

## Como Rodar Localmente

### Pré-requisitos
- **Node.js** 20+ (recomendado 22/24) e **npm** 10+
- **Docker** e **Docker Compose** (para o PostgreSQL)

### 1. Instalar dependências
```bash
npm install
```

### 2. Configurar variáveis de ambiente

**Backend (`app/api/.env`):** copie [app/api/.env.example](app/api/.env.example) para `app/api/.env` e ajuste os valores:
```env
PORT=3333
HOST=0.0.0.0
NODE_ENV=development
JWT_SECRET=troque-por-uma-chave-secreta-com-32-ou-mais-caracteres
CORS_ORIGIN=http://localhost:5173
APP_TIMEZONE=America/Sao_Paulo
DATABASE_URL="postgresql://postgres:password@localhost:5432/comanda_digital?schema=public"

# Opcional: upload de imagens no Cloudinary
CLOUDINARY_CLOUD_NAME=""
CLOUDINARY_API_KEY=""
CLOUDINARY_API_SECRET=""
CLOUDINARY_FOLDER="tavola"
```

**Frontend (`app/web/.env`):**
```env
VITE_API_URL=http://localhost:3333
```

### 3. Subir o banco e aplicar migrations
```bash
# Subir PostgreSQL 16 (porta 5432)
docker compose up -d

# Aplicar migrations e gerar Prisma Client
npx -w api prisma migrate dev

# (Opcional) Popular dados iniciais
npm run db:seed -w api
```

### 4. Iniciar API e Frontend juntos
```bash
npm run dev
```

- **Frontend:** `http://localhost:5173`
- **API:** `http://localhost:3333`
- **Health Check:** `http://localhost:3333/health`
- **Documentação Swagger (dev):** `http://localhost:3333/docs`

---

## Testes Automatizados

O projeto conta com 3 camadas de testes automatizados:

1. **Backend (`app/api`):** testes unitários de serviços (`orders`, `tabs`, `public-menu`), testes de integração HTTP com `app.inject()` nativo do Fastify (auth JWT, RBAC e validação Zod) e testes de isolamento de salas por empresa no Socket.IO.
2. **Frontend (`app/web`):** testes unitários e de componentes com Vitest + React Testing Library (`thermalPrinter.ts` com fila em `<iframe>` oculto, `KitchenQueue` com Auto-Impressão e deduplicação, `publicOrderUtils` e `PublicProductModal`).
3. **E2E (`e2e/`):** testes ponta a ponta com Playwright em viewport **Mobile (Pixel 7)** e **Desktop Chrome**, validando o Cardápio Digital (`/cardapio/:slug`, `/m/:qrToken`, `/minha-conta`) e a Cozinha KDS (`/cozinha` com Auto-Impressão e impressão térmica de teste).

```bash
# Rodar testes unitários e de integração (API + Web via Turborepo)
npm run test

# Rodar apenas Backend ou apenas Frontend
npm run test -w api
npm run test -w web

# Rodar com relatório de cobertura (v8)
npm run test:coverage -w api
npm run test:coverage -w web

# Rodar testes E2E (Playwright Mobile + Desktop)
npm run test:e2e

# Abrir interface visual do Playwright
npm run test:e2e:ui
```

> Na primeira execução do Playwright em uma máquina nova, instale o navegador Chromium com `npx playwright install chromium`.

---

## Scripts Disponíveis (Raiz)

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Inicia API e Web em modo desenvolvimento via Turborepo |
| `npm run build` | Compila API (`tsc`) e gera bundle de produção do Web (`tsc && vite build`) |
| `npm run lint` | Executa checagem de tipos na API e ESLint no Web |
| `npm run test` | Executa as suítes Vitest da API e do Web |
| `npm run test:e2e` | Executa os testes E2E Mobile e Desktop com Playwright |
| `npm run test:e2e:ui` | Abre o runner interativo do Playwright |
| `npm run start` | Inicia os builds de produção via Turborepo |
