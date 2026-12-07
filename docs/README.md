# Documentação — Dine

> Índice mestre da documentação técnica e de produto | Atualizado: 2026-12-06

**Comece por aqui:** [ESTADO.md](ESTADO.md) — onde o projeto está, o que entra no
lançamento e o que falta para publicar.

---

## Início Rápido

| Documento | Descrição |
|-----------|-----------|
| [Estado atual](ESTADO.md) | Escopo do lançamento, pendências, assinatura em stand-by |
| [Setup](development/setup.md) | Como rodar localmente (PostgreSQL + pnpm) |
| [Arquitetura](ARCHITECTURE_DOCUMENTATION.md) | Visão geral da arquitetura do sistema |
| [API Overview](api/overview.md) | Como usar a API REST |
| [ER Model](database/er-model.md) | Diagrama entidade-relacionamento |

---

## Stack (conferida no código)

| Camada | Tecnologia |
|--------|-----------|
| Banco | PostgreSQL 15+ |
| ORM | Prisma 7 (`@prisma/adapter-pg`) |
| Backend | Node.js + Express 4 + TypeScript, Socket.io 4, JWT, Zod |
| Frontend | Next.js 14 (App Router) + React 18 + Tailwind, Serwist (PWA) |
| Monorepo | pnpm workspace (`backend`, `frontend`) |
| Produção | VPS com Coolify (domínio próprio) |

---

## Negócio

| Documento | Descrição |
|-----------|-----------|
| [Planos e Entitlements](business/plans.md) | Start / Growth / Scale |
| [Billing e Assinaturas](business/billing.md) | Desenho original — **cobrança em stand-by** |
| [Monetização](business/monetization.md) | Modelo de receita |
| [Roadmap Comercial](business/roadmap-comercial.md) | Sprints e backlog SaaS |

---

## Backend

| Documento | Descrição |
|-----------|-----------|
| [Arquitetura](backend/architecture.md) | Express, Prisma, Socket.io |
| [Autenticação](backend/auth.md) | JWT, papéis, fluxos |
| [Rotas](backend/routes.md) | Mapa dos endpoints |
| [Middlewares](backend/middlewares.md) | auth, role, validate, error, feature |

---

## Frontend

| Documento | Descrição |
|-----------|-----------|
| [Arquitetura](frontend/architecture.md) | Next.js App Router, rotas, componentes |

---

## Banco de Dados

| Documento | Descrição |
|-----------|-----------|
| [Modelo ER](database/er-model.md) | Diagrama completo com Mermaid |
| [Migrations](database/migrations.md) | Comandos e boas práticas |
| [Convenções](database/conventions.md) | Padrões de nomenclatura e schema |

---

## API

| Documento | Descrição |
|-----------|-----------|
| [Overview](api/overview.md) | Base URL, auth, formato de resposta |

---

## Módulos

Status no lançamento: ✅ núcleo / ligado · ⏸️ desligado por feature flag ou em stand-by.

| Módulo | Status | Documento |
|--------|--------|-----------|
| Comanda | ✅ | [comanda.md](modules/comanda.md) |
| Pedido | ✅ | [pedido.md](modules/pedido.md) |
| Cardápio | ✅ | [cardapio.md](modules/cardapio.md) |
| Garçom | ✅ | [garcom.md](modules/garcom.md) |
| KDS (Cozinha/Bar/Sobremesas) | ✅ | [kds.md](modules/kds.md) |
| Caixa | ✅ | [caixa.md](modules/caixa.md) |
| Recepção (Reservas, Fila de Espera) | ✅ | [recepcao.md](modules/recepcao.md) |
| Dashboard | ✅ | [dashboard.md](modules/dashboard.md) |
| Relatórios | ✅ | [relatorios.md](modules/relatorios.md) |
| Usuários | ✅ | [usuarios.md](modules/usuarios.md) |
| Configurações | ✅ | [configuracoes.md](modules/configuracoes.md) |
| Super Admin | ✅ | [superadmin.md](modules/superadmin.md) |
| Cliente | ✅ | [cliente.md](modules/cliente.md) |
| Delivery | ⏸️ `delivery` | [delivery.md](modules/delivery.md) |
| Expedição | ⏸️ `delivery` | [expedicao.md](modules/expedicao.md) |
| CRM | ⏸️ `relacionamento` | [crm.md](modules/crm.md) |
| Cupons | ⏸️ `relacionamento` | [cupons.md](modules/cupons.md) |
| Automações | ⏸️ `relacionamento` | [automacoes.md](modules/automacoes.md) |
| Omnichannel | ⏸️ `omnichannel` | [omnichannel.md](modules/omnichannel.md) |
| Assinaturas | ⏸️ stand-by | [assinaturas.md](modules/assinaturas.md) |

---

## Decisões Arquiteturais (ADRs)

| ADR | Decisão |
|-----|---------|
| [ADR-001](adr/ADR-001-database-mysql-prisma.md) | MySQL + Prisma ORM — **substituído pelo ADR-007** |
| [ADR-002](adr/ADR-002-auth-jwt.md) | Autenticação JWT |
| [ADR-003](adr/ADR-003-frontend-nextjs.md) | Frontend Next.js App Router |
| [ADR-004](adr/ADR-004-realtime-socketio.md) | Realtime Socket.io |
| [ADR-005](adr/ADR-005-saas-billing-model.md) | Billing SaaS com Stripe — **suspenso** |
| [ADR-006](adr/ADR-006-byog-payment-gateway.md) | BYOG Payment Gateway (flag `pagamentos_online`) |
| [ADR-007](adr/ADR-007-migracao-postgresql.md) | Migração para PostgreSQL + Prisma 7 |
| [ADR-008](adr/ADR-008-escopo-lancamento-feature-flags.md) | Escopo de lançamento via feature flags |

---

## Desenvolvimento

| Documento | Descrição |
|-----------|-----------|
| [Setup](development/setup.md) | Ambiente de desenvolvimento |
| [Convenções](development/conventions.md) | Commits, branches, padrões |

---

## Prompts de IA

| Prompt | Uso |
|--------|-----|
| [backend-feature.md](prompts/backend-feature.md) | Implementar feature no backend |
| [frontend-component.md](prompts/frontend-component.md) | Criar tela ou componente |
| [bug-fix.md](prompts/bug-fix.md) | Corrigir bug |
| [api-endpoint.md](prompts/api-endpoint.md) | Criar endpoint de API |
| [database-migration.md](prompts/database-migration.md) | Criar migration |
| [code-review.md](prompts/code-review.md) | Revisão de código |
| [refactor.md](prompts/refactor.md) | Refatoração controlada |

---

## Referência conceitual

| Documento | Observação |
|-----------|------------|
| [MODELO_CONCEITUAL.md](MODELO_CONCEITUAL.md) | Princípios de produto — para o modelo de dados, vale o `er-model.md` |
| [HISTORIAS_USUARIO.md](HISTORIAS_USUARIO.md) | Histórias originais do MVP — parcial |

## Arquivo (histórico)

Planejamento inicial, checklists, auditorias de jun/2026 e status da
refatoração do backend foram movidos para [archive/](archive/README.md).
Não refletem o estado atual.
