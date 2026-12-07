# Tasks: Checkout loja publica

> feature: checkout-loja-publica

<!--
  Como ler este arquivo (o formato é verificado por `onp-spec audit`):
  - T-xxx = tarefa (código de rastreio, único no projeto inteiro).
  - Toda tarefa referencia em `Refs:` pelo menos uma história de usuário
    (US-xxx) ou critério de aceite (AC-xxx).
  - Toda tarefa lista os arquivos que cria/altera em `Arquivos:` — capriche:
    é o que decide o que `onp-spec plano` roda em PARALELO (arquivos
    disjuntos) e o que roda em sequência.
  - Campos opcionais por tarefa, usados pelo plano de execução:
    `- Modelo: claude-sonnet-5` e `- Esforço: alto` (baixo|medio|alto|xalto|max).
  - Uma tarefa só pode virar [concluida] quando os critérios de aceite dela
    tiverem prova PASS registrada por `onp-spec verify`.
  Status: pendente | em-andamento | concluida
    (atalho: `onp-spec tarefa <feature> <T-xxx> <status>`)
-->

## T-023 — Redirecionar mesa para acompanhamento após finalizar pedido [pendente]

- Refs: US-042, AC-069
- Arquivos: frontend/app/loja/[slug]/page.tsx
- Esforço: baixo
- Notas: só `enviarPedido()`; nenhuma mudança de backend.

## T-024 — Backend: expor `gatewayConfigurado` nos endpoints públicos de estabelecimento [pendente]

- Refs: AC-077, AC-081, AC-084
- Arquivos: backend/src/routes/cardapio.routes.ts
- Esforço: baixo
- Notas: pré-requisito de T-028 e T-029 (frontend precisa saber ANTES de
  tentar cobrar se o estabelecimento tem gateway). Não depende de nenhuma
  outra tarefa desta feature — pode rodar em paralelo com tudo.

## T-025 — Cupom de desconto no checkout de delivery [pendente]

- Refs: US-043, AC-070, AC-071
- Arquivos: frontend/app/pedido/delivery/page.tsx
- Esforço: medio
- Notas: mesmo arquivo de T-026/T-027 (login obrigatório) e T-028
  (pagamento online) — roda em sequência com elas, não em paralelo. Confirmar
  a assinatura de `validarCupom` (ASM-044 no design.md) antes de implementar.

## T-026 — Login/criar conta obrigatórios no checkout de delivery [pendente]

- Refs: US-044, AC-072, AC-073, AC-074
- Arquivos: frontend/app/pedido/delivery/page.tsx
- Esforço: alto
- Notas: mesmo arquivo de T-025/T-028 — sequencial com elas. Reaproveita
  `POST /api/cliente/delivery/login` (pré-checagem) e o próprio
  `iniciarPedidoDelivery` (revalidação atômica) — sem endpoint novo. Corrige
  o texto "e-mail" da spec para "telefone" (ASM-042).

## T-027 — Login opcional no check-in da mesa [pendente]

- Refs: US-045, AC-075, AC-076
- Arquivos: frontend/app/loja/[slug]/page.tsx
- Esforço: medio
- Notas: mesmo arquivo de T-023 — sequencial com ela. Reaproveita
  `POST /api/cliente/delivery/login` e o campo `clienteId` que
  `criarComandaClienteSchema` já aceita (sem mudança de backend).

## T-028 — Pagamento online real no checkout de delivery [pendente]

- Refs: US-046, AC-077, AC-078, AC-079, AC-080, AC-081
- Arquivos: frontend/app/pedido/delivery/page.tsx, frontend/app/pedido/pagamento/page.tsx
- Esforço: xalto
- Modelo: claude-opus-5
- Notas: depende de T-024 (`gatewayConfigurado`) e é sequencial com
  T-025/T-026 (mesmo arquivo `pedido/delivery/page.tsx`). Extrai
  `PainelPix`/`PainelCartao` de `pedido/pagamento/page.tsx` para reuso (ou
  redireciona pra lá passando `?comanda=`) — decidir na implementação.
  Confirmar ASM-046 (status `aguardando_pagamento` já existente em
  `Pedido.status`) antes de codar o estado inicial do pedido pago online.
  Envolve dinheiro real — revisar com cuidado extra antes de fazer merge.

## T-029 — Pagamento online real na mesa (por pedido ou comanda inteira) [pendente]

- Refs: US-047, AC-082, AC-083, AC-084
- Arquivos: frontend/app/pedido/acompanhar/page.tsx, frontend/app/pedido/pagamento/page.tsx
- Esforço: alto
- Modelo: claude-opus-5
- Notas: depende de T-024 (`gatewayConfigurado`). Compartilha
  `frontend/app/pedido/pagamento/page.tsx` com T-028 — se as duas rodarem na
  mesma janela de execução, tratar como sequenciais entre si apesar de
  `onp-spec plano` poder não detectar automaticamente (arquivo em comum).
  Estende a página para aceitar `?pedido=<id>` opcional (hoje só lê
  `?comanda=`), reaproveitando `gatewayService.iniciarCobranca` com
  `pedidoId`. Envolve dinheiro real — revisar com cuidado extra antes de
  fazer merge.
