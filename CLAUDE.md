# Dine (MVP)

## Visão geral
Plataforma Dine — gestão gastronômica para bares e restaurantes. MVP focado no módulo de comanda — controle via QR Code, suporte a comanda individual, separação automática de pedidos por destino (bar/cozinha), operação online + local/offline.

## Stack
Backend: Node.js + Express + TypeScript + Prisma (MySQL), JWT, multer, qrcode. Frontend: Next.js + TypeScript + Tailwind, axios, framer-motion, js-cookie.

## Estrutura
- `backend/` — API Node/Express (Prisma + MySQL)
- `frontend/` — Next.js (cliente, garçom, KDS)
- `database/` — scripts SQL
- `docs/` — documentação técnica
- `tmp/` — arquivos temporários

## Comandos principais
Workspace pnpm único na raiz (`pnpm-workspace.yaml` com `backend` e `frontend`): `pnpm install` na raiz instala tudo.
Backend: `pnpm --filter dine-backend run prisma:generate && pnpm --filter dine-backend run prisma:migrate && pnpm --filter dine-backend run prisma:seed && pnpm --filter dine-backend run dev`
Frontend: `pnpm --filter dine-frontend run dev` (script `start-rede.ps1` para servir na rede local)
Testes: `pnpm --filter dine-backend test`

## Observações
Vários `*.md` no backend documentando refatoração. Existe `extract-kizan.ts` e dados Kizan exportados — provável integração com sistema Kizan.

---

_Este arquivo serve como ficha técnica do projeto para o Claude. Quando esta pasta é aberta, o Claude lê este arquivo automaticamente para entender o projeto rapidamente._
