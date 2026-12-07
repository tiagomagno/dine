# Spec: Cardápio Online (admin)

> feature: cardapio-admin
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

Módulo "Cardápio Online" do painel admin (`admin/produtos/page.tsx`) — onde
o gestor cadastra categorias e produtos que alimentam a loja pública
(`/loja/[slug]`, ver [[loja-online]] para o redesenho visual da loja em si;
esta spec é sobre a TELA DE ADMINISTRAÇÃO do cardápio, não a loja pública).

Achados confirmados no código (não suposição):
- O card "Visualizar Cardápio" (`page.tsx:737-749`) aponta para `/cardapio?id=...`
  — essa rota **foi removida** no commit `c9f594d` (unificação da loja
  pública); o link está morto hoje.
- O card vazio de adicionar produto no grid ainda diz "Novo Prato"
  (`page.tsx:835`), enquanto o botão do topo já foi atualizado pra "Novo
  Produto" (`page.tsx:688`) — inconsistência de nome dentro da mesma tela.
- Categorias são criadas só por campo de texto livre (`criarCategoria`,
  `page.tsx:330`, `criarCategoriaNoProduto`, `page.tsx:363`) — nenhuma
  sugestão ou preset.
- O fluxo de criar produto (`criarProduto`, `page.tsx:258-328`) funciona
  (testado ao vivo: `POST /api/produtos` retornou 201 com dados válidos) —
  mas o tratamento de erro (`page.tsx:314,324-326`) descarta a mensagem real
  do backend (`throw new Error('Erro ao criar produto')`, sem ler
  `response.json()`) e sempre mostra o texto genérico "Erro ao salvar
  produto. Verifique sua conexão e tente novamente." — mesmo padrão de bug
  encontrado em [[mesas-qrcode]]. Isso é a causa mais provável do "dando
  erro ao cadastrar novo produto" relatado: alguma validação real (ex.
  campo obrigatório vazio) falhou e a tela nunca disse qual.
- Já existe infraestrutura pronta pra importar o cardápio da Kizan Sushi
  Express: `backend/prisma/seed-kizan.ts` (23 categorias, produtos com
  preço/descrição) e `backend/kizan-data.json` (export de uma importação
  anterior) — o script hoje mira "o primeiro estabelecimento com um admin"
  (`seed-kizan.ts:190-195`), não um estabelecimento específico.
- Confirmado: a conta `testefinal@tiagomagno.com.br` existe, com
  estabelecimento "Bar do Magno" (`tipoNegocio: 'restaurante_bar'`, 3
  categorias hoje: Sanduíches, Cervejas, Drinks).

## Histórias

### US-027 — Ter o cardápio da Kizan Sushi como dado de teste

Como pessoa testando o sistema, quero o cardápio real da Kizan Sushi Express
importado para uma conta de teste, para validar o painel de produtos e a
loja pública com um catálogo grande e realista, em vez de poucos itens de
exemplo.

#### AC-049 — Importação roda contra o estabelecimento certo

- **Dado** a conta `testefinal@tiagomagno.com.br` (estabelecimento "Bar do
  Magno") já existente
- **Quando** o script de importação (adaptado de `seed-kizan.ts` para aceitar
  um e-mail/estabelecimento alvo, em vez de pegar "o primeiro admin
  encontrado") é executado
- **Então** as categorias e produtos da Kizan Sushi são criados dentro do
  "Bar do Magno" — sem apagar as 3 categorias (Sanduíches, Cervejas, Drinks)
  já existentes na conta, sem afetar nenhum outro estabelecimento

### US-028 — Escolher categorias sugeridas em vez de digitar do zero

Como gestor cadastrando o cardápio pela primeira vez, quero ver sugestões de
categoria já prontas para o meu tipo de negócio, para não precisar pensar
do zero em como organizar o cardápio.

#### AC-050 — Sugestões aparecem conforme o tipo de negócio do estabelecimento

- **Dado** o modal de criar categoria aberto, num estabelecimento com
  `configuracoes.tipoNegocio` definido (ver `cadastro-estabelecimento`,
  AC-022)
- **Quando** o modal renderiza
- **Então** uma lista de categorias sugeridas para aquele tipo de negócio
  aparece como chips clicáveis (ex. restaurante/bar → "Entradas",
  "Pratos Principais", "Bebidas", "Sobremesas"; delivery only → categorias
  mais focadas em prontos-para-levar) — clicar num chip preenche o campo de
  nome, sem obrigar a digitar

#### AC-051 — Sugestões são só um ponto de partida, totalmente editável

- **Dado** a lista de categorias sugeridas
- **Quando** o gestor cria, edita ou exclui uma categoria (sugerida ou não)
- **Então** o comportamento é o mesmo de qualquer categoria hoje — nada
  trava, nada é "fixo"; a lista de sugestões é só uma referência de UI, não
  um registro que precisa ser mantido em sincronia

### US-029 — Ver os nomes corretos nos cards do cardápio

Como gestor navegando o painel de produtos, quero que os textos da tela
reflitam a nomenclatura atual (Produto, não Prato; Loja Online, não
Cardápio), para não ficar em dúvida se são coisas diferentes.

#### AC-052 — Card vazio de adicionar produto diz "Novo Produto"

- **Dado** a grade de produtos de uma categoria sem nenhum produto ainda (ou
  o card fixo de adicionar, ao final da grade)
- **Quando** a tela renderiza
- **Então** o texto do card diz "Novo Produto" (não mais "Novo Prato") —
  mesmo texto do botão do topo da tela

#### AC-053 — Card "Visualizar Cardápio" abre a loja online de verdade

- **Dado** o card "Visualizar Cardápio" no topo da tela de produtos
- **Quando** o gestor clica
- **Então** o texto do card diz "Visualizar Loja Online" e o link abre
  `/loja/{slug}` (a loja pública que existe hoje) em vez da rota `/cardapio`
  removida — sem mais link morto

### US-030 — Saber por que o cadastro de produto falhou

Como gestor cadastrando um produto, quero ver a mensagem real quando algo dá
errado, para saber o que corrigir em vez de só ver "Erro ao salvar produto".

#### AC-054 — Erro de criação/edição de produto mostra a causa real

- **Dado** uma tentativa de criar ou editar produto que o backend rejeita
  (ex. preço inválido, campo obrigatório ausente)
- **Quando** a resposta da API não é `ok`
- **Então** o toast de erro mostra a mensagem específica devolvida pelo
  backend (`response.json().error` ou `.message`), não o texto genérico
  fixo — mesmo padrão já usado corretamente em `/cadastro` (`cadastro/page.tsx`)

## Fora de escopo

- Redesenho visual da loja pública em si — coberto por [[loja-online]].
- Upload/gestão de imagem de produto — já existe, não muda nesta spec.
- Editor de adicionais/ingredientes — já existe, não muda nesta spec.
- Importação de outros cardápios além da Kizan Sushi (a importação vira um
  script reutilizável, mas só a Kizan é rodada nesta spec).

## Suposições

<!-- O que estamos ASSUMINDO sem confirmação. Status: aberta | confirmada | invalidada -->

| ID | Suposição | Status | Resolução |
|---|---|---|---|
| ASM-028 | A lista de categorias sugeridas por `tipoNegocio` (US-028) é uma constante no frontend (mapa tipo→sugestões), sem tabela nova no banco — mantém consistência com os presets de `tipoNegocio` já feitos em `cadastro-estabelecimento` (constante `TIPOS_NEGOCIO`) | aberta | — |
| ASM-029 | A importação da Kizan Sushi (US-027) roda como script manual (`npx tsx`), não como uma feature de UI ("importar cardápio" no painel) — é uma ferramenta de massa de teste, não um recurso do produto | aberta | — |

## Perguntas em aberto

<!-- O que ainda não sabemos. Status: aberta | respondida -->

| ID | Pergunta | Status | Resposta |
|---|---|---|---|
| Q-008 | Quais categorias sugeridas exatas por tipo de negócio (US-028)? A spec registra a necessidade, mas a lista final de nomes por tipo (`restaurante_bar`, `delivery_only`, `hotel_hospedagem`, `todos_canais`) precisa de validação do usuário antes de virar tarefa. | aberta | — |
