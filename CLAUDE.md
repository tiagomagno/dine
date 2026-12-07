# Dine (MVP)

## Visão geral
Plataforma Dine — gestão gastronômica para bares e restaurantes. MVP focado no módulo de comanda — controle via QR Code, suporte a comanda individual, separação automática de pedidos por destino (bar/cozinha), operação online + local/offline.

## Stack
Backend: Node.js + Express + TypeScript + Prisma 7 (PostgreSQL, via `@prisma/adapter-pg`), JWT, Zod, Socket.io, multer, qrcode. Frontend: Next.js 14 + TypeScript + Tailwind, axios, framer-motion, js-cookie, Serwist (PWA). Produção: VPS com Coolify.

## Estrutura
- `backend/` — API Node/Express (Prisma + PostgreSQL)
- `frontend/` — Next.js (cliente, garçom, KDS)
- `database/` — scripts SQL
- `docs/` — documentação técnica (**estado atual e pendências em `docs/ESTADO.md`**; histórico em `docs/archive/`)
- `tmp/` — arquivos temporários

## Comandos principais
Workspace pnpm único na raiz (`pnpm-workspace.yaml` com `backend` e `frontend`): `pnpm install` na raiz instala tudo.
Backend: `pnpm --filter dine-backend run prisma:generate && pnpm --filter dine-backend run prisma:migrate && pnpm --filter dine-backend run prisma:seed && pnpm --filter dine-backend run dev`
Frontend: `pnpm --filter dine-frontend run dev` (script `start-rede.ps1` para servir na rede local)
Testes: `pnpm --filter dine-backend test`

## Observações
- Estado atual, escopo do lançamento e pendências: `docs/ESTADO.md`.
- Módulos fora do MVP (delivery, CRM/cupons/avaliações/automações, omnichannel, pagamentos online, multi-loja) estão **desligados por feature flag** (`backend/src/services/featureFlag.service.ts` ↔ `frontend/lib/features.ts`, manter os dois em sincronia). Reservas e fila de espera ficam ligadas. Ver `docs/adr/ADR-008-escopo-lancamento-feature-flags.md`.
- Pagamento da conta do cliente é feito na casa (garçom/caixa). Cobrança da assinatura da plataforma está em stand-by (Stripe removido; Asaas × Mercado Pago em avaliação).
- Existe `backend/extract-kizan.ts`, `prisma/seed-kizan.ts` e dados Kizan exportados — dados vindos do sistema Kizan (importação para seed).

---

_Este arquivo serve como ficha técnica do projeto para o Claude. Quando esta pasta é aberta, o Claude lê este arquivo automaticamente para entender o projeto rapidamente._
