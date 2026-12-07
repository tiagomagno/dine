# Tasks: Loja online

> feature: loja-online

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

## T-001 — Endpoint público de destaques (mais pedidos + nota) [concluida]

- Refs: US-020, US-021, AC-039, AC-040, AC-045
- Arquivos: backend/src/services/lojaDestaques.service.ts, backend/src/routes/cardapio.routes.ts, backend/src/__tests__/lojaDestaques.resumirAvaliacoes.test.ts
- Notas: GET /api/cardapio/loja/:slug/destaques — top 8 produtos por quantidade vendida em 90 dias (sem cancelados/recusados, só disponíveis); nota só com 5+ avaliações. Sem migration.

## T-002 — Barra de oferta, menu fixo, banner principal e selos [concluida]

- Refs: US-017, US-018, US-019, US-020, AC-034, AC-035, AC-036, AC-037, AC-038, AC-039
- Arquivos: frontend/components/loja/Vitrine.tsx, frontend/app/loja/[slug]/page.tsx, frontend/app/loja/layout.tsx, frontend/tailwind.config.js
- Notas: banner principal usa os banners cadastrados (auto-avanço mantido); sem banner, usa a capa (Configurações > Loja Online) ou a cor da marca. Barra de oferta só com cupom e flag `relacionamento`. Fonte condensada Anton (next/font) só em /loja.

## T-003 — "Mais Pedidos" e cards com foto grande [concluida]

- Refs: US-021, US-022, AC-040, AC-041, AC-042
- Arquivos: frontend/components/loja/Vitrine.tsx, frontend/app/loja/[slug]/page.tsx
- Notas: sem vendas ainda, o carrossel mostra os produtos já marcados como destaque ("Destaques da casa") — usa campo existente, sem schema novo.

## T-004 — Rodapé da loja e quantidade no detalhe do produto [concluida]

- Refs: US-024, AC-044
- Arquivos: frontend/components/loja/Vitrine.tsx, frontend/app/loja/[slug]/page.tsx, backend/src/routes/cardapio.routes.ts
- Notas: /cardapio/loja/:slug passa a devolver endereco/cidade/estado. Sacola vira gaveta lateral no computador (aberta pelo menu fixo).
