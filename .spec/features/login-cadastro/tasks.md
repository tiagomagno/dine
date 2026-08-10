# Tasks: Login, cadastro e onboarding da plataforma

> feature: login-cadastro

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

## T-001 — Backend: calcular cadastroCompleto e embutir no JWT [concluida]
- Refs: US-002, AC-003
- Arquivos: backend/src/services/auth.service.ts, backend/src/controllers/auth.controller.ts
- Notas: mesmos 8 campos já checados hoje em `(painel)/layout.tsx`
  (nomeFantasia, cep, logradouro, numero, bairro, cidade, estado, telefone).
  Contrato desta tarefa (o claim `cadastroCompleto` no payload do JWT) é
  usado por T-002, T-003, T-005 e T-006 — decidir a forma antes de começar
  as outras.

## T-002 — Backend: reemitir token ao concluir o wizard [concluida]

- Refs: US-002, AC-014
- Arquivos: backend/src/services/auth.service.ts, backend/src/controllers/auth.controller.ts, frontend/app/boas-vindas/page.tsx
- Notas: no handler de conclusão do wizard (`PUT /api/auth/me/estabelecimento`,
  `handleFinish` no frontend), devolver um novo JWT com
  `cadastroCompleto: true`. Depende de T-001 (mesma lógica de cálculo).
  Verificado manualmente via browser (PUT real + decode do JWT devolvido) e
  depois coberto por teste automatizado com Prisma mockado via
  `jest.unstable_mockModule` (`auth.reemiteTokenWizard.test.ts`) — primeiro
  teste do projeto a mockar o Prisma; convenção que pode ser reaproveitada
  em specs futuras.

## T-003 — Backend: token com prazo variável (manter conectado) [concluida]
- Refs: US-005, AC-009, AC-010
- Arquivos: backend/src/services/auth.service.ts, backend/src/controllers/auth.controller.ts
- Notas: `gerarToken` ganha parâmetro de prazo (`'30d'` quando
  `manterConectado` vier `true` no body do login, senão `JWT_EXPIRES_IN`
  como hoje). Mesmos arquivos de T-001/T-002 — roda em sequência com elas.

## T-004 — Backend: envio de e-mail de reset de senha via Resend [concluida]
- Refs: US-004, AC-006, AC-007, AC-008
- Arquivos: backend/src/services/email.service.ts, backend/src/services/auth.service.ts, backend/package.json, backend/.env.example
- Notas: novo wrapper fino sobre o SDK `resend`; chamado a partir de
  `forgotPassword()`. Remetente usa o domínio de teste do Resend
  (`onboarding@resend.dev`) por enquanto (ASM-003). Nunca deixar o
  `resetToken` vazar na resposta HTTP em produção (comportamento que já
  existe hoje — preservar).

## T-005 — Frontend: gate de onboarding no middleware [concluida]
- Refs: US-001, US-002, AC-001, AC-002, AC-005
- Arquivos: frontend/middleware.ts, frontend/package.json
- Notas: usa `jose` (nova dependência) pra verificar a assinatura do JWT no
  Edge Runtime e ler o claim `cadastroCompleto`. Depende do contrato
  definido em T-001 — não começar antes dele fechar.

## T-006 — Frontend: cookie de sessão + "manter conectado" no login [concluida]
- Refs: US-001, US-005, AC-009, AC-010
- Arquivos: frontend/app/auth/login/page.tsx, frontend/app/auth/callback/page.tsx
- Notas: grava o token também em cookie (`js-cookie`, já é dependência do
  projeto), além do localStorage já existente; envia `manterConectado` no
  body do POST de login. Depende do contrato de T-001 e T-003. Arquivo
  disjunto de T-005 — pode rodar em paralelo com ela depois que T-001/T-003
  fecharem.

## T-007 — Frontend: corrigir banner de cadastro incompleto (link e cálculo) [concluida]
- Refs: US-003, AC-004, AC-025
- Arquivos: frontend/app/(painel)/layout.tsx
- Notas: troca `/boas-vindas/completar-perfil` (rota inexistente) por
  `/boas-vindas` (AC-004). Corrige a causa raiz do banner aparecer sempre
  (AC-025): `const est = data.estabelecimento` (linha 50) deve virar
  `data.workspaces?.[0]?.estabelecimento` — mesma variável usada pro nome
  exibido e pro `aceitaDelivery`/`aceitaConsumoLocal`, também quebrados
  hoje. Depois que T-001 expuser `cadastroCompleto` pronto (AC-003), trocar
  o cálculo local de `isFullyConfigured` por só ler esse campo do backend —
  regenerar/ajustar esta tarefa se T-001 fechar primeiro. Sem dependência
  de outra tarefa pra começar; pode rodar em paralelo com qualquer uma.

## T-008 — Frontend: modal de termos de privacidade [concluida]
- Refs: US-006, AC-011, AC-012, AC-013
- Arquivos: frontend/app/cadastro/page.tsx, frontend/app/boas-vindas/page.tsx, frontend/components/TermosModal.tsx
- Notas: extrai o texto que JÁ EXISTE em `boas-vindas/page.tsx:972-985`
  (Step5) para o componente novo `TermosModal` (ASM-006/007) — não escrever
  texto novo. Liga 3 pontos quebrados no mesmo modal: o link solto de
  `/cadastro`, e os 2 links "Termos de Uso"/"Política de Privacidade"
  dentro do wizard (`page.tsx:989-990`, hoje `href="#"`). A caixa de texto
  inline do wizard continua existindo como está — só os 2 links passam a
  abrir o modal. Sem dependência de nenhuma outra tarefa — pode rodar em
  paralelo com qualquer uma.
