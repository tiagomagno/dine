# Spec: Loja online

> feature: loja-online
> status: implementada (2026-12-06) — ver tasks.md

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

Redesenho visual da loja pública (`frontend/app/loja/[slug]/page.tsx`, fase
"catálogo") usando como referência real https://brasaburguer.tech/ (delivery
de hambúrguer, tema escuro+laranja) — estudado ao vivo em desktop e mobile
(ver [design.md](design.md) para a análise da referência e evidência visual).
O DINE é multi-tenant: cada estabelecimento tem seu próprio nome, logo e cor
(`configuracoes.corPrimaria`) — nada da identidade Brasa Burger (nome, fotos,
laranja fixo) entra na spec; só os PADRÕES estruturais generalizáveis.

A loja pública hoje já resolve 3 contextos (mesa/QR com check-in, individual
presencial, delivery), já tem carrossel de banners reais (`Banner`,
CRUD em `/admin/banners`), catálogo por categoria, carrinho, cupom e pedido
mínimo — ver design.md para o que já existe vs. o que é novo. Esta spec cobre
só os GAPS estruturais observados contra a referência: hero de abertura,
barra de oferta fixa, nav fixo, selos de confiança, seção de destaque,
apresentação de imagem nos cards, e a dúvida sobre o checkout da sacola.

Uma sessão anterior ("Resumo de alterações pendentes",
`local_59b9caf1-61b2-44a7-8723-e70a476acaa4`) discutiu um briefing de marca
(Brasa Burger Co.) ligado à decisão "Catálogo virar loja pública" — já
implementada (commit `c9f594d`). A busca no histórico dessa sessão (~4500
mensagens) não localizou decisões explícitas de escopo além disso para o
redesenho visual em si; onde a spec dependeu de inferência, ficou registrada
como Suposição ou Pergunta abaixo, não como fato.

## Histórias

### US-017 — Ver um hero de abertura antes do cardápio

Como visitante que abre a loja pela primeira vez, quero ver de cara uma tela
de impacto com a identidade do estabelecimento, para entender rapidamente
onde estou e me sentir convidado a pedir.

#### AC-034 — Hero ocupa a primeira dobra da tela

- **Dado** a fase "catálogo" carregando (mesa, individual ou delivery)
- **Quando** a página termina de carregar
- **Então** o primeiro elemento visível é um bloco hero de largura e altura
  cheias (ao menos a viewport inicial, em desktop e mobile) com o nome do
  estabelecimento, uma imagem de fundo e um botão que rola até o cardápio —
  substitui a posição atual do carrossel de banners (hoje uma faixa de
  48-64px de altura no meio da página)

#### AC-035 — Hero reaproveita os banners já cadastrados

- **Dado** que já existem banners ativos (`Banner`, `/admin/banners`)
- **Quando** o hero renderiza
- **Então** ele usa os banners existentes como conteúdo (imagem, título,
  subtítulo, cupom) com o mesmo auto-avanço/paginação que o carrossel atual
  já tem — nenhum dado de banner é perdido, só a apresentação (posição,
  tamanho) muda; sem banner cadastrado, o hero mostra nome do
  estabelecimento sobre a cor de marca, sem foto

### US-018 — Ver a oferta em destaque assim que a loja abre

Como visitante interessado em economizar, quero ver um cupom de oferta
assim que abro a loja, para não perder um desconto disponível.

#### AC-036 — Barra de oferta fixa aparece quando há cupom ativo

- **Dado** um banner ativo com `cupomCodigo` preenchido
- **Quando** a loja carrega
- **Então** uma barra fina fica fixa no topo (acima do header/nav) com o
  texto da oferta e um botão para copiar o código — reaproveita a função
  `copiarCupom` já existente; sem banner com cupom, a barra não aparece

#### AC-037 — Barra de oferta pode ser fechada

- **Dado** a barra de oferta visível
- **Quando** o visitante clica no botão de fechar
- **Então** a barra some e o header assume o topo pelo resto da sessão
  (não deve reaparecer a cada navegação até a página recarregar)

### US-019 — Navegar por atalhos fixos no topo

Como visitante navegando o cardápio, quero um menu fixo com atalhos, para
pular direto para o cardápio ou tirar uma dúvida sem procurar.

#### AC-038 — Nav sticky com links de seção

- **Dado** a loja carregada (fase catálogo)
- **Quando** o visitante rola a página
- **Então** um nav fixo (abaixo da barra de oferta, quando presente)
  permanece visível com atalhos para o topo (hero) e o cardápio — mantém as
  abas de categoria já existentes junto a este nav, sem duplicar navegação

### US-020 — Ver selos de confiança logo após o hero

Como visitante decidindo se pede naquele lugar, quero ver sinais rápidos de
confiança, para decidir sem precisar rolar a loja inteira.

#### AC-039 — Selos aparecem abaixo do hero, só com dado real

- **Dado** um estabelecimento com pelo menos 5 avaliações registradas
  (`Avaliacao`) e/ou horário de entrega configurado
  (`configuracoes.tempoMedioEntrega`)
- **Quando** a loja renderiza
- **Então** uma faixa de selos aparece com os dados disponíveis (nota média
  calculada a partir de `Avaliacao`, tempo médio de entrega quando
  `aceitaDelivery`) — um selo sem dado correspondente simplesmente não
  aparece; nenhum número é inventado ou fixo

#### AC-045 — Selo de nota exige volume mínimo de avaliações

- **Dado** um estabelecimento com menos de 5 avaliações registradas
- **Quando** a loja renderiza
- **Então** o selo de nota média não aparece (decidido com o usuário —
  Q-006: evita expor uma média calculada sobre poucas avaliações) — os
  demais selos (tempo de entrega etc.) continuam seguindo a regra normal
  de AC-039

### US-021 — Ver os itens mais pedidos antes do cardápio completo

Como visitante decidindo o que pedir, quero ver os itens em destaque, para
decidir mais rápido sem rolar o cardápio inteiro.

#### AC-040 — Seção de destaque entre os selos e as categorias

- **Dado** que o cardápio tem produtos
- **Quando** a loja renderiza a fase catálogo
- **Então** uma seção horizontal roladora (ex.: "Mais Pedidos") aparece
  antes da lista completa por categoria, com um subconjunto de produtos —
  cada card com foto, nome e preço; os produtos exibidos são calculados
  automaticamente (mais vendidos, via agregação sobre pedidos já feitos —
  decidido com o usuário, Q-005), sem campo manual de "destaque" no
  cadastro do produto

### US-022 — Ver os cards de produto com apresentação de imagem consistente

Como visitante olhando o cardápio, quero ver os produtos de forma
consistente mesmo quando algum item não tem foto cadastrada, para o
cardápio parecer organizado.

#### AC-041 — Espaço de imagem reservado mesmo sem foto

- **Dado** um produto sem `imagemUrl`
- **Quando** o card é renderizado
- **Então** o espaço da imagem continua reservado, do mesmo tamanho que os
  produtos com foto, com um placeholder visual — hoje o card recolhe e
  perde esse espaço quando não há `imagemUrl`

#### AC-042 — Foto do produto ganha mais destaque no card

- **Dado** um produto com `imagemUrl`
- **Quando** o card é renderizado
- **Então** a imagem ocupa uma área proporcionalmente maior que a atual
  (hoje 24x24, ver [design.md](design.md) para a dimensão proposta),
  alinhado à referência visual (fotos grandes, quadradas)

### US-024 — Ver dados de contato e horário no rodapé da loja

Como visitante que quer confirmar um detalhe antes de pedir, quero ver
endereço, telefone e horário no rodapé, para tirar dúvidas rápidas sem sair
da página.

#### AC-044 — Rodapé com dados do estabelecimento

- **Dado** um estabelecimento com endereço, telefone e/ou horário
  configurados
- **Quando** o visitante rola até o fim da loja
- **Então** um rodapé mostra os dados disponíveis (endereço,
  telefone/WhatsApp, resumo do horário de funcionamento via
  `obterStatusHorario`) — campos ausentes simplesmente não aparecem; o link
  "Dúvidas" do nav (US-019) aponta para este rodapé/WhatsApp existente

## Fora de escopo

- Fluxo de check-in de mesa/QR (nome + telefone) e a tela de check-in
  inteira (fase "checkin") — já validado e funcionando, nenhuma mudança
  (ver ASM-022).
- Resolução de loja por slug, carrinho, cupom de desconto, pedido mínimo,
  modal de adicionais/ingredientes, divisão de conta e avaliação
  pós-consumo — comportamento mantido como está.
- **Checkout inline na sacola** (passos Pedido/Endereço/Pagamento dentro do
  drawer, como na referência) — decidido com o usuário (Q-004): mantém
  `/pedido/delivery` como página separada, sem nenhuma alteração nela. Uma
  história candidata (rascunho de US-023/AC-043) chegou a ser desenhada
  para esse comportamento e foi retirada da spec após a decisão — os
  códigos ficam aposentados, não reutilizar.
- Sistema de FAQ com perguntas/respostas cadastráveis pelo admin (a
  referência tem uma seção de dúvidas em acordeão) — fora de escopo, ver
  ASM-020.
- Conta de cliente / login na sacola (a referência tem "Entrar/Cadastrar")
  — o DINE não tem conta de cliente hoje (comanda usa nome+telefone sem
  autenticação); fora de escopo deste redesenho.
- Campo manual de "produto em destaque" no schema — decidido com o usuário
  (Q-005): "Mais Pedidos" usa cálculo automático (produtos mais vendidos),
  sem coluna nova em `Produto`.

## Suposições

<!-- O que estamos ASSUMINDO sem confirmação. Status: aberta | confirmada | invalidada -->

| ID | Suposição | Status | Resolução |
|---|---|---|---|
| ASM-017 | O hero (US-017) usa o banner de maior prioridade (maior `ordem`, ativo, dentro da vigência) como conteúdo principal; sem banner cadastrado, o hero cai para nome do estabelecimento + cor de marca, sem foto | aberta | — |
| ASM-018 | O selo de avaliação (AC-039) usa a média de `Avaliacao.notaAtendimento`/`notaComida` que já existe no banco — não cria um sistema de avaliação novo; exige um novo endpoint de leitura agregada (sem migration); só aparece com 5+ avaliações (AC-045, Q-006) | aberta | — |
| ASM-019 | A cor "laranja" da referência é só ilustrativa da marca Brasa Burger; toda a paleta do redesenho usa `configuracoes.corPrimaria` do estabelecimento (var `--brand` já existente hoje), preservando o tema claro/escuro atual | aberta | — |
| ASM-020 | O nav "Dúvidas" (US-019/AC-044) aponta para o rodapé/WhatsApp já existente (`WhatsAppButton`) — não cria um sistema de FAQ cadastrável novo | aberta | — |
| ASM-021 | "Mais Pedidos" (US-021) usa cálculo automático (contagem de itens vendidos), sem campo manual novo no schema | confirmada | decidido com o usuário (Q-005) |
| ASM-022 | O fluxo de mesa/QR check-in e a comanda individual presencial permanecem 100% intocados na lógica; o redesenho visual do topo (hero, barra de oferta, nav, selos) se aplica igualmente às 3 fases de catálogo, mas a fase "checkin" em si (tela de nome/telefone) não é tocada | aberta | — |
| ASM-023 | O login de cliente visto na referência ("Acesse sua conta" dentro da sacola) não é replicado — o DINE não tem conta de cliente hoje e criar uma está fora do escopo deste redesenho visual | aberta | — |

## Perguntas em aberto

<!-- O que ainda não sabemos. Status: aberta | respondida -->

| ID | Pergunta | Status | Resposta |
|---|---|---|---|
| Q-004 | O checkout de delivery deve migrar para dentro da sacola (passos Pedido/Endereço/Pagamento inline, como na referência) ou continuar como página separada `/pedido/delivery`? | respondida | Continua como página separada — `/pedido/delivery` não é alterada nesta feature |
| Q-005 | "Mais Pedidos" (US-021) deve ser calculado automaticamente (produto mais vendido) ou definido manualmente por um campo "destaque" no produto (exigiria alteração de schema)? | respondida | Cálculo automático — sem campo novo no schema |
| Q-006 | O selo de avaliação (AC-039) deve exigir um número mínimo de avaliações antes de aparecer (ex.: só mostrar com 5+ avaliações), para não expor uma nota calculada sobre 1 avaliação isolada? | respondida | Sim — mínimo de 5 avaliações (AC-045) |
