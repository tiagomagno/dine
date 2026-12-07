# Spec: Reservas

> feature: reservas
> status: rascunho

<!--
  Como ler este arquivo (o formato é verificado por `onp-spec audit`):
  - US-xxx = história de usuário · AC-xxx = critério de aceite
    ASM-xxx = suposição · Q-xxx = pergunta em aberto
    São códigos de rastreio: ligam a especificação às tarefas e aos testes.
  - Toda história de usuário precisa de pelo menos um critério de aceite.
  - Todo critério de aceite precisa de Dado/Quando/Então completos.
  - Os códigos são únicos no projeto inteiro (nunca reutilize um número).
  - Suposições e Perguntas em aberto são OBRIGATÓRIAS: se não há nenhuma,
    escreva "Nenhuma." — mas desconfie: quase toda feature esconde uma.
-->

## Contexto

Módulo "Reservas" do painel admin (`admin/recepcao/reservas/page.tsx`).
Usuário relatou 4 pontos; investigação no código confirma 3 e contradiz 1
(registrado como pergunta, não decidido sozinho):

1. **"Não está aparecendo o botão de reservar"** — confirmado, mas não é bug
   de renderização escondendo algo: a tela nunca teve um botão. O formulário
   "Nova Reserva" fica **sempre visível**, numa coluna lateral fixa
   (`page.tsx:172-256`), diferente do padrão "botão → modal" usado em
   Produtos/Mesas/Categorias. Isso explica o usuário não achar um "botão de
   reservar" — ele esperava o mesmo padrão das outras telas.
2. **Telefone sem máscara** — confirmado: `<input type="tel">` puro
   (`page.tsx:194-201`), sem reaproveitar `maskTelefone` (que já existe,
   duplicada em `boas-vindas/page.tsx:102-112` e
   `admin/configuracoes/page.tsx:64-74`).
3. **Data/hora com tema nativo** — confirmado: `<input type="date">`
   (`page.tsx:218-224`) e `<input type="time">` (`page.tsx:228-234`) do
   navegador, sem componente customizado.
4. **"Deve haver uma listagem de cards"** — **não confirmado**: a listagem
   já é uma grade de cards (`grid grid-cols-1 md:grid-cols-2 gap-4`,
   `page.tsx:269`), com nome, telefone, status, data/hora, nº de pessoas e
   ações — não é tabela nem lista simples. Registrado como Q-009: talvez o
   pedido seja sobre um layout de card diferente (ex. estilo Kanban), não
   "ter cards" (que já existe).

O `model Reserva` (`schema.prisma:875-900`) já tem um enum de status
(`pendente | confirmada | cancelada | concluida`, default `pendente`) que
serve exatamente para o pedido 5 do usuário: reserva solicitada pela loja
pública, caindo neste painel como pendente de validação.

## Histórias

### US-032 — Encontrar como criar uma reserva

Como recepcionista/gestor, quero um botão claro de "Nova Reserva" que abre
o formulário, para não precisar procurar onde preencher os dados — no mesmo
padrão das outras telas do painel (Produtos, Mesas).

#### AC-056 — Botão "Nova Reserva" abre o formulário

- **Dado** o painel de Reservas
- **Quando** a tela carrega
- **Então** existe um botão "Nova Reserva" visível (mesmo padrão dos botões
  "Novo Produto"/"Nova Mesa"); clicar nele abre o formulário (modal ou
  painel deslizante — ver design da implementação), que hoje fica sempre
  aberto ocupando a lateral da tela

### US-033 — Preencher telefone e data/hora com uma UI agradável

Como recepcionista preenchendo uma reserva, quero o telefone formatado
automaticamente e seletores de data/hora customizados (não o calendário
nativo cru do navegador), para uma experiência consistente com o resto do
painel.

#### AC-057 — Campo de telefone aplica máscara ao digitar

- **Dado** o formulário de nova reserva
- **Quando** o usuário digita o telefone
- **Então** a máscara `(00) 00000-0000` é aplicada automaticamente — reusa
  a função `maskTelefone` já existente (extraída para um util compartilhado,
  ver ASM-031, em vez de continuar duplicada)

#### AC-058 — Data e hora usam componente customizado, não o nativo do navegador

- **Dado** o formulário de nova reserva
- **Quando** o usuário escolhe data e horário
- **Então** os campos usam um componente de data/hora com o visual do
  design system do painel (mesma paleta, tipografia), em vez de
  `<input type="date">`/`<input type="time">` nativos

### US-034 — Receber pedidos de reserva feitos pela loja pública

Como gestor, quero que reservas solicitadas pelos clientes na loja pública
cheguem neste painel como pendentes de validação, para eu confirmar ou
recusar sem precisar de um canal separado (telefone/WhatsApp).

#### AC-059 — Loja pública tem um formulário de solicitar reserva

- **Dado** a loja pública (`/loja/[slug]`, contexto mesa ou individual —
  ver [[loja-online]] para o redesenho geral da loja)
- **Quando** o cliente preenche nome, telefone, data/hora e nº de pessoas
  num formulário de "Solicitar Reserva" e envia
- **Então** uma `Reserva` é criada com `status: 'pendente'`, via um
  endpoint público novo (não existe rota pública de reserva hoje — todas
  exigem `authMiddleware` + `requireGestor`, `gestor.routes.ts:23,96-99`)

#### AC-060 — Reserva pendente aparece no painel para validar

- **Dado** uma reserva criada pela loja pública (`status: 'pendente'`)
- **Quando** o gestor abre o painel de Reservas
- **Então** ela aparece na listagem com um indicador visual de "pendente de
  validação", com ações para confirmar (`status: 'confirmada'`) ou recusar
  (`status: 'cancelada'`) — reaproveita o `PATCH .../status` que já existe
  (`recepcao.controller.ts:84-154`)

## Fora de escopo

- Mudar o `model Reserva` ou os status possíveis — o enum já cobre o fluxo
  necessário.
- Notificação automática (SMS/WhatsApp/e-mail) ao cliente quando a reserva
  é confirmada/recusada — fora de escopo, fica para uma spec futura se
  virar prioridade.
- Fila de Espera — spec própria, ver [[fila-espera]].

## Suposições

<!-- O que estamos ASSUMINDO sem confirmação. Status: aberta | confirmada | invalidada -->

| ID | Suposição | Status | Resolução |
|---|---|---|---|
| ASM-031 | `maskTelefone`, hoje duplicada em `boas-vindas/page.tsx` e `admin/configuracoes/page.tsx`, vira uma função em `frontend/lib/` reaproveitada nos três lugares (as duas existentes + Reservas) — não uma terceira cópia | aberta | — |

## Perguntas em aberto

<!-- O que ainda não sabemos. Status: aberta | respondida -->

| ID | Pergunta | Status | Resposta |
|---|---|---|---|
| Q-009 | O usuário pediu "deve haver uma listagem de cards visualmente falando" — mas a tela já é uma grade de cards hoje (`page.tsx:269`). O pedido é sobre outro estilo de card (ex. mais visual, tipo Kanban por status) ou o relato foi sobre uma versão diferente da tela? Precisa de confirmação antes de redesenhar algo que já existe. | aberta | — |
