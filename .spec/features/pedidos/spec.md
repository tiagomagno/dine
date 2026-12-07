# Spec: Pedidos

> feature: pedidos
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

Módulo "Pedidos" do painel admin (`admin/pedidos/page.tsx`, Kanban por
status). Hoje só existe criação de pedido pela loja pública/QR
(`POST /api/pedidos`, rota pública) — não há como o próprio gestor lançar um
pedido manualmente (telefone, balcão, WhatsApp) nem dados de exemplo para
testar o Kanban sem operar a loja pública de ponta a ponta.

Investigação confirmou (sem suposição): não existe rota admin de criação de
pedido, nenhum controller `criarPedidoAdmin`, e nenhum seed do projeto cria
`Pedido`/`Comanda`/`PedidoItem` de teste hoje.

## Histórias

### US-025 — Lançar um pedido manualmente pelo painel

Como gestor que recebe um pedido por telefone ou balcão, quero lançar esse
pedido direto no painel, para ele entrar no mesmo fluxo (Kanban, cozinha/bar)
dos pedidos que vêm da loja pública.

#### AC-046 — Botão "Novo Pedido" no painel de Pedidos

- **Dado** o painel de Pedidos (`admin/pedidos`)
- **Quando** a tela carrega
- **Então** existe um botão "Novo Pedido" visível (mesmo padrão visual dos
  botões "Novo Produto"/"Nova Mesa" já existentes em outras telas do painel)

#### AC-047 — Formulário cria um pedido válido com itens do cardápio

- **Dado** o botão "Novo Pedido" clicado
- **Quando** o gestor preenche nome do cliente, telefone, escolhe produtos do
  cardápio já cadastrado (com quantidade) e confirma
- **Então** uma comanda nova (`tipoComanda: 'individual'`) e um pedido com
  status `recebido` são criados — o pedido aparece na coluna "Novos" do
  Kanban, com os mesmos dados (itens, subtotal, total) que um pedido feito
  pela loja pública teria

### US-026 — Ver pedidos de exemplo em cada etapa do Kanban

Como pessoa testando o sistema, quero pedidos de exemplo já carregados em
cada status do Kanban, para validar o fluxo (mudar status, abrir o drawer,
ver a cozinha reagir) sem precisar operar a loja pública inteira antes.

#### AC-048 — Seed cria 4 pedidos, um por status do Kanban

- **Dado** o script de seed de pedidos de teste executado
  (`npx tsx prisma/seed-pedidos-teste.ts`, ver ASM-026)
- **Quando** o script termina
- **Então** existem 4 comandas + pedidos novos, um em cada status que o
  Kanban reconhece como coluna própria: `recebido` (Novos), `confirmado`
  (Confirmados), `em_preparo` (Em Preparo), `saiu_para_entrega` (Em Entrega)
  — cada um com nome de cliente, ao menos 1 item de um produto real já
  cadastrado no estabelecimento, e total calculado corretamente

## Fora de escopo

- Mudar a lógica do Kanban (colunas, transições de status) — só usar o que
  já existe.
- Pedido manual anexado a uma comanda de mesa já aberta (ex. garçom
  lançando na comanda 12) — esta spec cobre só a criação de uma comanda
  nova avulsa; comanda de mesa já é resolvida pelo painel do garçom.
- Edição/cancelamento de pedido já lançado (usa os fluxos que já existem no
  Kanban).

## Suposições

<!-- O que estamos ASSUMINDO sem confirmação. Status: aberta | confirmada | invalidada -->

| ID | Suposição | Status | Resolução |
|---|---|---|---|
| ASM-024 | O pedido manual (US-025) sempre cria uma comanda nova do tipo `individual` — não existe opção de anexar a uma comanda de mesa já aberta nesta primeira versão | aberta | — |
| ASM-025 | O formulário de novo pedido reaproveita a lista de produtos já carregada em `admin/produtos` (mesmo formato de seleção), sem precisar de um componente de busca novo | aberta | — |
| ASM-026 | O seed de teste (US-026/AC-048) é um script novo (`backend/prisma/seed-pedidos-teste.ts`), rodado manualmente pelo desenvolvedor quando quiser dados de teste — não roda automaticamente no `npm run prisma:seed` padrão, pra não poluir ambientes que não pediram | aberta | — |
| ASM-027 | O seed mira o estabelecimento do usuário logado no momento (mesmo padrão que `seed-kizan.ts` usa: primeiro estabelecimento com um admin) — não é parametrizável por e-mail nesta primeira versão | aberta | — |

## Perguntas em aberto

<!-- O que ainda não sabemos. Status: aberta | respondida -->

| ID | Pergunta | Status | Resposta |
|---|---|---|---|
| Q-007 | O pedido manual (US-025) deve suportar forma de pagamento/status de pagamento no momento da criação, ou sempre nasce como "a confirmar" (igual um pedido de delivery recebido)? | aberta | — |
