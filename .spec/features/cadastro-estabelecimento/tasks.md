# Tasks: Cadastro estabelecimento

> feature: cadastro-estabelecimento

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

## T-015 — Backend: novos campos em `configuracoes` (redes sociais, tipo de negócio, horário de feriado) [concluida]
- Refs: AC-017, AC-022, AC-023
- Arquivos: backend/src/services/auth.service.ts, backend/src/utils/horario.ts
- Esforço: medio
- Notas: `atualizarEstabelecimento` monta `novasConfiguracoes` campo a campo
  (não faz spread de `data`) — adicionar `redesSociais` (array
  `{rede, valor}`), `tipoNegocio` (string do preset escolhido) e
  `horarioFeriado` (string `"HH:MM - HH:MM"`, mesmo formato legado de
  `horarioSegSex`/`horarioSabDom`) à whitelist. `horarioFeriado` deve virar
  `configuracoes.horarios.feriado` (`{ativo, abre, fecha}`) através de uma
  função nova em `horario.ts` (mesmo padrão de
  `converterHorarioLegadoParaSemana`) — sem alterar
  `dentroDoHorarioFuncionamento` (decisão registrada em design.md: Feriados
  não tem lógica de calendário nesta feature). Arquivo disjunto de todas as
  tarefas de frontend — pode rodar em paralelo com qualquer uma delas.

## T-016 — Frontend: extrair `StepNavigation` (sidebar de etapas) e layout de duas colunas [concluida]
- Refs: US-007, AC-015
- Arquivos: frontend/components/onboarding/StepNavigation.tsx, frontend/app/boas-vindas/page.tsx
- Esforço: alto
- Notas: novo componente `StepNavigation` (sidebar esquerda fixa: check
  verde nas etapas concluídas, destaque na atual, cinza nas futuras — ver
  design.md). Reestrutura `BoasVindasPage` de coluna única + banner pra
  duas colunas (sidebar + `main` do formulário); remove o banner "Bem-vindo,
  {nome}!" e a `ProgressBar` horizontal atual. Base estrutural pra todas as
  outras tarefas de frontend — roda primeiro, antes delas, no mesmo arquivo
  (`page.tsx`), então sempre em sequência com T-017/018/019/020/021/022.

## T-017 — Frontend: Dados do Negócio — Nome Fantasia/Razão Social lado a lado, Telefone/WhatsApp obrigatório, Redes Sociais [concluida]
- Refs: US-008, AC-016, AC-017
- Arquivos: frontend/app/boas-vindas/page.tsx
- Esforço: medio
- Notas: `Step1` (Nome Fantasia + Razão Social) troca de duas linhas
  `md:col-span-2` empilhadas pra duas colunas lado a lado. Migra
  "Telefone Comercial" (renomeado "Telefone/WhatsApp", vira obrigatório)
  de `Step2` pra `Step1`, junto de nova seção Redes Sociais (botão
  "Adicionar rede social" + lista de redes comuns + ícone após selecionada)
  — usa o campo `redesSociais` de T-015. Depende de T-016 (layout) e T-015
  (contrato do campo); mesmo arquivo de T-016/018/019/020/021/022 —
  sequencial com elas.

## T-018 — Frontend: CEP obrigatório, busca automática e campos derivados compactos [concluida]
- Refs: US-009, AC-018, AC-019, AC-020
- Arquivos: frontend/app/boas-vindas/page.tsx
- Esforço: medio
- Notas: `buscarCep` (hoje só no clique da lupa) passa a disparar sozinho
  ao completar os 8 dígitos do CEP (`onChange`/`onBlur`, com debounce).
  Logradouro/bairro/cidade/estado, após busca bem-sucedida, viram
  exibição compacta somente-leitura (só Número e Complemento continuam
  input). CEP vazio bloqueia o avanço do Step2 (`handleSubmit`). Mesmo
  arquivo de T-016/017/019/020/021/022 — sequencial com elas.

## T-019 — Frontend: remover etapa "Responsável", wizard vira 4 etapas [concluida]
- Refs: US-010, AC-021
- Arquivos: frontend/app/boas-vindas/page.tsx
- Esforço: baixo
- Notas: remove `Step3` (Responsável da Conta) e `SidebarStep3`; renumera
  `TABS`, `goNext`/`goBack` (limite `Math.min(s + 1, 5)` vira 4) e o
  roteamento de steps em `BoasVindasPage`. Nome/e-mail/senha do gestor já
  vêm preenchidos de `/cadastro` — nenhuma tela nova substitui esta etapa
  (fora de escopo, conforme spec.md). Mesmo arquivo de
  T-016/017/018/020/021/022 — sequencial com elas.

## T-020 — Frontend: seletor de tipo de negócio em cards (presets) na etapa Operação [concluida]
- Refs: US-011, AC-022
- Arquivos: frontend/app/boas-vindas/page.tsx
- Esforço: medio
- Notas: cards clicáveis (Restaurante/Bar, Delivery only, Hotel/Hospedagem,
  Todos os canais — ver design.md decisão 3) no topo do `Step4`. Selecionar
  um card pré-marca `aceitaConsumoLocal`/`aceitaDelivery`/`aceitaRetirada`
  (já existem no form) e `operaHospedado` (novo campo, usa o contrato de
  T-015); os toggles continuam editáveis manualmente depois — o preset só
  define o estado inicial, não trava os campos. Depende de T-015 (contrato
  `tipoNegocio`); mesmo arquivo de T-016/017/018/019/021/022 — sequencial
  com elas.

## T-021 — Frontend: categoria "Feriados" no horário de funcionamento [concluida]
- Refs: US-011, AC-023
- Arquivos: frontend/app/boas-vindas/page.tsx
- Esforço: baixo
- Notas: adiciona 3ª linha "Feriados" na lista de horários do `Step4`
  (mesmo componente de seleção de `horarioSegSex`/`horarioSabDom`), campo
  novo `horarioFeriado` no `FormData` — envia pro contrato de T-015. Mesmo
  arquivo de T-016/017/018/019/020/022 — sequencial com elas.

## T-022 — Frontend: correção visual dos selects de horário [concluida]
- Refs: US-011, AC-024
- Arquivos: frontend/app/boas-vindas/page.tsx
- Esforço: baixo
- Notas: ajusta espaçamento entre ícone (`calendar_today`/`weekend`) e
  rótulo, e adiciona indicador visual de dropdown nos `<select>` de horário
  do `Step4` — sem reproduzir bug específico (ASM-012: correção
  preventiva). Mesmo arquivo de T-016/017/018/019/020/021 — sequencial com
  elas.
