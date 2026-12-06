# Documentação de Arquitetura — Dine

> Documento de referência da arquitetura completa da plataforma | Atualizado: 2026-12-06 (PostgreSQL, escopo de lançamento, Stripe removido)

---

## Visão Geral

O **Dine** é uma plataforma SaaS B2B de gestão gastronômica. Permite que bares e restaurantes operem com comandas digitais via QR Code, delivery, KDS (Kitchen Display System), CRM, automações de marketing e canais omnichannel — tudo sob um modelo de assinatura recorrente.

---

## Diagrama de Arquitetura do Sistema

```mermaid
graph TB
    subgraph Clientes["Interfaces"]
        LP[Landing Page]
        PainelAdmin[Painel Admin / Gestor]
        GarcomApp[Garçom]
        KDS[KDS Cozinha/Bar]
        CaixaApp[Caixa]
        ClienteQR[Cliente via QR Code]
        DeliveryApp[Delivery/Carrinho]
        EntregadorApp[App Entregador]
        SuperAdminApp[Super Admin]
    end

    subgraph Backend["Backend Express + TypeScript"]
        API[API REST<br/>Express + TypeScript]
        WS[Socket.io<br/>Realtime]
        Auth[JWT Auth Middleware]
        Roles[Role Middleware]
    end

    subgraph Data["Dados"]
        PG[(PostgreSQL<br/>Prisma 7 ORM)]
        Uploads[/uploads<br/>estático/]
    end

    subgraph SaaS["Billing SaaS"]
        Billing[Provedor de cobrança<br/>em definição: Asaas / Mercado Pago<br/>stand-by]
    end

    subgraph BYOG["BYOG Gateways — flag pagamentos_online (desligada)"]
        MP[MercadoPago]
        PagarMe[Pagar.me]
        Asaas[Asaas]
    end

    subgraph External["Canais Externos — flag omnichannel (desligada)"]
        iFood[iFood]
        WA[WhatsApp]
        Rappi[Rappi]
    end

    Clientes -->|HTTP/REST| API
    Clientes <-->|Socket.io| WS
    API --> Auth
    Auth --> Roles
    Roles --> PG
    API -.-> Billing
    API --> MP
    API --> PagarMe
    API --> Asaas
    External -->|Webhook POST| API
    API --> Uploads
```

---

## Stack Tecnológica

### Backend
| Tecnologia | Versão | Propósito |
|-----------|--------|-----------|
| Node.js | 18+ | Runtime |
| Express | 4.x | HTTP Server |
| TypeScript | 5.x | Tipagem |
| Prisma | 7.x | ORM + Migrations (adapter `@prisma/adapter-pg`) |
| PostgreSQL | 15+ | Banco de Dados |
| Socket.io | 4.x | Realtime |
| JWT | — | Autenticação |
| Zod | — | Validação |
| ~~Stripe SDK~~ | — | Removido em 2026-10 — cobrança em stand-by |

### Frontend
| Tecnologia | Versão | Propósito |
|-----------|--------|-----------|
| Next.js | 14+ | Framework React |
| TypeScript | 5.x | Tipagem |
| Tailwind CSS | 3.x | Estilização |
| shadcn/ui | — | Componentes |
| axios | — | HTTP Client |
| framer-motion | — | Animações |
| Socket.io Client | — | Realtime |

---

## Modelo de Multi-Tenancy

Cada restaurante é um **Estabelecimento** (tenant). O isolamento é feito por `estabelecimentoId` em todas as entidades operacionais.

```
JWT payload: { id, tipo, estabelecimentoId }
                                     ↑
                    Usado em TODA query para filtrar dados
```

---

## Camadas da Aplicação

```
HTTP Request
    ↓
Middlewares (CORS → JSON → auth → role → validate)
    ↓
Controller (req/res → chama service)
    ↓
Service (lógica de negócio → chama Prisma)
    ↓
Prisma ORM → PostgreSQL
    ↓
Controller emite evento Socket.io (se necessário)
    ↓
HTTP Response
```

---

## Modelo de Dados (Resumo)

O sistema tem ~30 entidades organizadas em grupos:

1. **Core Operacional:** Estabelecimento, Usuario, Mesa, GrupoMesa, Categoria, Produto, Comanda, Pedido, PedidoItem
2. **SaaS/Financeiro:** Plano, Assinatura, CredencialGateway, Transacao, PagamentoParcial
3. **CRM/Delivery:** Cliente, EnderecoCliente, Corrida, LocalizacaoEntregador
4. **Avançado:** Avaliacao, Cupom, CanalExterno, PedidoExterno, RegraAutomacao, FilaEspera, Reserva

Ver diagrama ER completo em `docs/database/er-model.md`.

---

## Módulos do Sistema

| Módulo | Papéis | Documentação |
|--------|--------|-------------|
| Comanda | Cliente, Garçom, Admin | [comanda.md](modules/comanda.md) |
| Pedido / KDS | Cozinha, Bar, Expedição | [pedido.md](modules/pedido.md), [kds.md](modules/kds.md) |
| Delivery | Cliente, Entregador, Admin | [delivery.md](modules/delivery.md) |
| Garçom | Garçom, Admin | [garcom.md](modules/garcom.md) |
| Caixa | Caixa, Admin | [caixa.md](modules/caixa.md) |
| Cardápio | Público, Admin | [cardapio.md](modules/cardapio.md) |
| CRM | Admin | [crm.md](modules/crm.md) |
| Cupons | Cliente, Admin | [cupons.md](modules/cupons.md) |
| Automações | Admin | [automacoes.md](modules/automacoes.md) |
| Omnichannel | Admin, Canais Externos | [omnichannel.md](modules/omnichannel.md) |
| Dashboard | Admin | [dashboard.md](modules/dashboard.md) |
| Expedição | Admin | [expedicao.md](modules/expedicao.md) |
| Recepção | Admin | [recepcao.md](modules/recepcao.md) |
| Assinaturas | Admin (cobrança em stand-by) | [assinaturas.md](modules/assinaturas.md) |
| Super Admin | Superadmin | [superadmin.md](modules/superadmin.md) |

---

## Decisões Arquiteturais

Ver ADRs em `docs/adr/`:
- [ADR-001](adr/ADR-001-database-mysql-prisma.md) — MySQL + Prisma (substituído) · [ADR-007](adr/ADR-007-migracao-postgresql.md) — PostgreSQL + Prisma 7
- [ADR-002](adr/ADR-002-auth-jwt.md) — JWT Auth
- [ADR-003](adr/ADR-003-frontend-nextjs.md) — Next.js App Router
- [ADR-004](adr/ADR-004-realtime-socketio.md) — Socket.io
- [ADR-005](adr/ADR-005-saas-billing-model.md) — Billing Stripe (suspenso: Stripe removido)
- [ADR-006](adr/ADR-006-byog-payment-gateway.md) — BYOG (módulo `pagamentos_online`, desligado no lançamento)
- [ADR-007](adr/ADR-007-migracao-postgresql.md) — Migração para PostgreSQL + Prisma 7
- [ADR-008](adr/ADR-008-escopo-lancamento-feature-flags.md) — Escopo de lançamento via feature flags

---

## Melhorias Identificadas

Ver relatório histórico em `docs/archive/audit-2026-06/improvements.md` e o estado atual em `docs/ESTADO.md`.

Itens da auditoria de jun/2026 já resolvidos: credenciais BYOG criptografadas
(`utils/gateway-crypto.ts`), `/api/seed-personas` bloqueado em produção e
rate limiting global da API (`app.ts`).

Prioridades atuais (detalhes em `docs/ESTADO.md`):
- Proteger as rotas públicas de `/api/comandas` (listar ativas, alterar status)
- Regras de troca de mesa e de entrada em comanda aberta
- Cobrança da assinatura (provedor em definição) e entitlements por plano
