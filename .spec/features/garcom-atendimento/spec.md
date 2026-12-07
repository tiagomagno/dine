# Spec: Garçom — listagem e panorama de atendimento

> feature: garcom-atendimento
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

Pedido novo (não é bug): uma tela dentro do módulo "Garçom" que lista os
garçons do estabelecimento com panorama geral de pedidos atendidos por cada
um e histórico de atendimento.

Investigação encontrou uma lacuna estrutural que muda o tamanho da feature:
**hoje não existe nenhuma relação entre garçom e comanda/pedido no banco**.
`Comanda` e `Pedido` não têm `garcomId` nem equivalente
(`schema.prisma:329-437`). O único campo próximo é `Pedido.aprovadoPor`
(`schema.prisma:412`, `String?` solto, sem relação FK, preenchido com
`req.userId` só quando um garçom aprova um pedido —
`garcom.controller.ts:96`) e `HistoricoStatusPedido.usuarioId`
(`schema.prisma:472-486`, relação real, mas é histórico de transição de
status, não atribuição de atendimento).

Mais um complicador: o cadastro padrão de estabelecimento cria **um único
usuário genérico "Garçom"** com código de acesso compartilhado
(`GARCOM-{slug}`, `auth.service.ts:441-447`) — todos os garçons da casa
logam com a mesma conta. Um painel "por garçom" só faz sentido depois de
cada garçom ter login individual (isso já é possível hoje, criando
manualmente em `admin/usuarios`, mas não é o fluxo padrão).

Por isso esta spec tem duas partes: uma pergunta de arquitetura que precisa
ser respondida antes de qualquer tarefa (Q-010), e as histórias descrevem o
resultado esperado assumindo que a resposta seja "sim, vale investir nisso".

## Histórias

### US-038 — Ver a lista de garçons do estabelecimento

Como gestor, quero ver todos os garçons cadastrados no meu estabelecimento
num só lugar, para saber quem está ativo sem procurar na lista geral de
usuários.

#### AC-065 — Lista de garçons dentro do módulo Garçom

- **Dado** o painel admin, seção "Vendas" → "Garçom"
- **Quando** a tela carrega
- **Então** aparece a lista de usuários com `tipo: 'garcom'` do
  estabelecimento (reaproveitando os dados que `admin/usuarios` já busca,
  `usuario.service.ts:22-35`) — nome, status ativo/inativo, e login
  individual ou compartilhado (ver AC-067)

### US-039 — Ver quantos pedidos cada garçom atendeu

Como gestor, quero ver um panorama de quantos pedidos cada garçom atendeu
(hoje, na semana), para entender a distribuição de trabalho da equipe.

#### AC-066 — Card de panorama por garçom

- **Dado** a lista de garçons (US-038), com login individual (AC-067)
- **Quando** a tela renderiza
- **Então** cada garçom mostra a contagem de comandas atendidas no período
  selecionado (mesmo filtro hoje/mês/ano do dashboard, ver
  `admin/dashboard`) — calculado a partir de `Comanda.garcomId` (campo novo,
  ver design.md), não do campo solto `aprovadoPor`

### US-040 — Login individual por garçom

Como gestor, quero que cada garçom da minha equipe tenha login próprio, para
o sistema saber quem atendeu cada comanda de forma confiável.

#### AC-067 — Criar garçom com código de acesso individual

- **Dado** o cadastro de um novo garçom (via `admin/usuarios`, fluxo que já
  existe)
- **Quando** o gestor salva
- **Então** o garçom recebe um código de acesso único (já é o comportamento
  de `usuario.service.ts:37-70` quando criado manualmente) — o código
  genérico compartilhado (`GARCOM-{slug}`) deixa de ser o único caminho
  documentado/sugerido no onboarding para adicionar garçons (ver Q-010
  sobre o quão fundo essa migração de hábito precisa ir)

### US-041 — Ver o histórico de atendimento de um garçom

Como gestor, quero abrir o histórico de um garçom específico e ver as
comandas que ele atendeu, para investigar um caso específico ou avaliar
desempenho ao longo do tempo.

#### AC-068 — Histórico de comandas por garçom

- **Dado** um garçom selecionado na lista (US-038)
- **Quando** o gestor abre o histórico dele
- **Então** aparece a lista de comandas com `garcomId` daquele garçom,
  ordenadas por data, com status final (paga/cancelada) e valor total

## Fora de escopo

- Ranking/gamificação entre garçons (comissão, metas) — não foi pedido.
- Mudar o painel operacional do garçom (`frontend/app/garcom/`) além do
  necessário para gravar `garcomId` — a tela de atendimento em si continua
  mostrando todas as comandas ativas do estabelecimento (comportamento
  atual, não pedido para mudar).
- Login individual obrigatório imposto retroativamente (forçar todo
  estabelecimento existente a migrar) — só o fluxo de criação passa a
  reforçar login individual; contas com código compartilhado continuam
  funcionando (ver Q-010).

## Suposições

<!-- O que estamos ASSUMINDO sem confirmação. Status: aberta | confirmada | invalidada -->

| ID | Suposição | Status | Resolução |
|---|---|---|---|
| ASM-033 | `garcomId` (novo, nullable) é adicionado em `Comanda` — não em `Pedido` — porque o atendimento é por comanda (uma comanda pode ter vários pedidos ao longo do tempo, todos do mesmo garçom que a abriu); migration aditiva, sem quebrar comandas já existentes (`garcomId` fica `null` nelas) | aberta | — |
| ASM-034 | `garcomId` é setado no momento em que a comanda é aberta pelo garçom logado (ex. painel `frontend/app/garcom/`) — comandas abertas pela loja pública/QR (sem garçom envolvido) ficam com `garcomId: null` e não entram no panorama de nenhum garçom | aberta | — |

## Perguntas em aberto

<!-- O que ainda não sabemos. Status: aberta | respondida -->

| ID | Pergunta | Status | Resposta |
|---|---|---|---|
| Q-010 | Esta feature exige uma migration nova (`garcomId` em `Comanda`) e depende de login individual por garçom para os dados fazerem sentido — hoje a maioria das contas usa o código compartilhado `GARCOM-{slug}`. Vale investir nisso agora (migration + convencer o usuário a criar login individual por garçom), ou a prioridade é menor que os outros 5 módulos desta rodada? | aberta | — |
