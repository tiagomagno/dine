# Setup do Ambiente de Desenvolvimento — Dine

> Atualizado: 2026-12-06 · stack real conferida no código (`backend/prisma/schema.prisma`, `package.json`)

---

## Pré-requisitos

- Node.js 20+ (testado com Node 25)
- **PostgreSQL 15+** rodando em `localhost:5432` (o projeto migrou de MySQL para PostgreSQL — ver [ADR-007](../adr/ADR-007-migracao-postgresql.md))
- **Redis** em `localhost:6379` (ou `REDIS_URL`) — usado na blacklist de tokens do login. **Sem Redis, toda rota autenticada fica pendurada** (o painel não carrega); a loja pública funciona.
- pnpm 9+ (workspace único na raiz: `pnpm-workspace.yaml` com `backend` e `frontend`)
- Git

---

## Variáveis de Ambiente

### Backend (`backend/.env`) — base em `backend/.env.example`

```env
DATABASE_URL=postgresql://postgres:SUA_SENHA@localhost:5432/dine
JWT_SECRET=uma-chave-longa-e-aleatoria
JWT_EXPIRES_IN=7d
CORS_ORIGIN=http://localhost:3000
FRONTEND_URL=http://localhost:3000
BACKEND_URL=http://localhost:3001
NODE_ENV=development
PORT=3001
REDIS_URL=redis://localhost:6379   # padrão se omitido

# Opcionais
RESEND_API_KEY=            # e-mail de recuperação de senha
GOOGLE_CLIENT_ID=          # login social
MICROSOFT_CLIENT_ID=       # login social
```

> `MYSQL_SOURCE_URL` só é usado pelo script de migração de dados legado
> (`backend/prisma/migration-mysql-to-postgres/`). Não é necessário para rodar o sistema.
>
> Não há mais variáveis do Stripe: a integração foi removida. A cobrança da
> assinatura está em stand-by (ver [ESTADO.md](../ESTADO.md)).

### Frontend (`frontend/.env.local`)

```env
NEXT_PUBLIC_API_URL=http://localhost:3001/api
```

---

## Rodando localmente

```bash
# 1. Na raiz do repositório: instala backend + frontend
pnpm install

# 2. Banco: gera o client, aplica as migrations e (opcional) popula
pnpm --filter dine-backend run prisma:generate
pnpm --filter dine-backend run prisma:migrate
pnpm --filter dine-backend run prisma:seed

# 3. API (http://localhost:3001)
pnpm --filter dine-backend run dev

# 4. Frontend (http://localhost:3000) — em outro terminal
pnpm --filter dine-frontend run dev
```

Health check: `GET http://localhost:3001/health`

No Claude Code (app desktop) os dois servidores também sobem pelo
`.claude/launch.json` (configurações `backend` e `frontend`).

### Servir na rede local (testar no celular)

```powershell
cd frontend
.\start-rede.ps1
```

---

## Testes

```bash
# Backend (Jest)
pnpm --filter dine-backend test

# Frontend (Vitest)
cd frontend && npx vitest run
```

---

## Seed de Personas

Para popular o banco com dados de teste (estabelecimentos com produtos e usuários):

```bash
# Via API (apenas em development):
POST http://localhost:3001/api/seed-personas
```

| Persona | Estabelecimento | Email | Senha |
|---------|-----------------|-------|-------|
| Carlos | Bar do Carlos | carlos@bar.com | 123456 |
| Mariana | Restaurante Sabor | mariana@rest.com | 123456 |
| Ricardo | Mix Gastrobar | ricardo@mix.com | 123456 |

---

## Módulos ligados/desligados

Os módulos fora do núcleo são controlados por feature flags globais no painel
do superadmin (`/superadmin/configuracoes`). Padrões e lista completa em
[ESTADO.md](../ESTADO.md#escopo-do-lançamento).

---

## Estrutura de Branches

| Branch | Finalidade |
|--------|-----------|
| `main` | Produção |
| `pre-prod` | Homologação |
| `dev` | Desenvolvimento |
| `feature/*` | Novas features |
| `fix/*` | Correções |
| `hotfix/*` | Urgências |

Nunca desenvolver diretamente em `main`. Ver `docs/development/conventions.md`.
