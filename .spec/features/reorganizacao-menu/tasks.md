# Tasks: Reorganização do menu lateral (nova IA)

> feature: reorganizacao-menu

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

## T-009 — Frontend: reescrever o menu lateral com as 5 seções [concluida]
- Refs: US-012, AC-026, US-013, AC-027
- Arquivos: frontend/components/PainelSidebar.tsx
- Notas: `getMenu()` reescrito do zero — Dashboard solto no topo (como já é
  hoje) + Vendas/Produção/Relacionamento/Gestão. Nenhum `href` muda de rota
  nesta tarefa (isso é só reagrupamento visual); Sobremesas entra aqui como
  item de menu, mas sua rota só existe depois de T-011. Área de
  Entrega/Canais de Venda/Automações/Banners saem do array do menu nesta
  tarefa (ficam só acessíveis pelas abas criadas em T-013/T-014).

## T-010 — Backend: estação Sobremesas no schema [concluida]
- Refs: US-014, AC-028
- Arquivos: backend/prisma/schema.prisma, backend/prisma/migrations/
- Notas: adiciona `SOBREMESAS` ao `enum DestinoCategoria` — migration
  puramente aditiva. Sem mudança de controller (já filtra por `destino`
  genericamente). Task base para T-011 e T-012.

## T-011 — Frontend: painel de produção de Sobremesas [concluida]
- Refs: US-014, AC-029
- Arquivos: frontend/app/(painel)/sobremesas/page.tsx
- Notas: espelha `(painel)/cozinha/page.tsx` e `(painel)/bar/page.tsx` —
  mesmo componente/endpoint, só troca o filtro de `destino` e
  textos/ícone. Depende de T-010 (precisa do valor `SOBREMESAS` existir).

## T-012 — Frontend: formulário de categoria oferece Sobremesas [concluida]
- Refs: US-014, AC-028
- Arquivos: frontend/app/(painel)/admin/produtos/page.tsx
- Notas: adiciona "Sobremesas" como terceira opção de destino no
  cadastro/edição de categoria (hoje só Cozinha/Bar). Depende de T-010.

## T-013 — Frontend: Estabelecimentos absorve Área de Entrega e Canais de Venda [concluida]
- Refs: US-015, AC-030, AC-031
- Arquivos: frontend/app/(painel)/admin/estabelecimentos/page.tsx, frontend/app/(painel)/admin/areas-entrega/page.tsx, frontend/app/(painel)/admin/canais/page.tsx
- Notas: tela de Estabelecimentos ganha abas "Área de Entrega" e "Canais de
  Venda"; decidir na implementação se reaproveita os componentes existentes
  via import ou move o conteúdo pra dentro do arquivo novo (design.md
  deixou em aberto de propósito — resultado observável é o que importa).

## T-014 — Frontend: tela Campanhas absorve Automações e Banners [concluida]
- Refs: US-016, AC-032, AC-033
- Arquivos: frontend/app/(painel)/admin/campanhas/page.tsx, frontend/app/(painel)/admin/automacoes/page.tsx, frontend/app/(painel)/admin/banners/page.tsx
- Notas: nova tela `campanhas` com abas "Automações" e "Banners". Mesma
  decisão de reaproveitamento de T-013.
