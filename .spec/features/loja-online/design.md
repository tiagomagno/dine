# Design: loja-online

## Referência visual (brasaburguer.tech — desktop e mobile, capturado ao vivo)

Estrutura observada de cima para baixo:

1. **Barra de oferta fina, fixa no topo** ("Oferta da Brasa: 15% OFF com
   BRASA15 · Copiar cupom"), com botão de fechar (X).
2. **Header/nav fixo** logo abaixo: logo, status "Aberto agora" + tempo de
   entrega, botão "Acompanhar pedido", botão "Sacola" (com contador) e ícone
   de conta.
3. **Hero full-bleed**: ocupa a primeira dobra inteira (desktop e mobile),
   foto do produto como plano de fundo, headline em duas linhas, subtítulo
   curto, CTA "Pedir agora →" e um chip de cupom lado a lado, e abaixo os
   selos de confiança ("★ 4,9 +800 avaliações · 🔥 Feito na hora · 🛵 Entrega
   rápida").
4. **Chips de categoria** horizontais logo abaixo do hero (Todos, Destaques,
   Combos, Burgers, Frango, Acompanhamentos, Bebidas, Sobremesas).
5. **Seção "Mais Pedidos"**: carrossel horizontal com cards menores que
   trazem uma etiqueta de destaque ("MAIS PEDIDO", "NOVO", "CHEF INDICA",
   "PROMOÇÃO"), foto grande quadrada, nome, descrição curta, preço e botão
   "+".
6. **Seção "Hambúrgueres" / "Combos & Acompanhamentos"**: mesma estrutura de
   card, agora por categoria completa (não é o cardápio inteiro em lista
   vertical — é outro carrossel horizontal por categoria em destaque).
7. **Banner de oferta secundário** ("2 BURGERS. 1 NOITE MEMORÁVEL." — cupom
   QUARTA).
8. **"Seu pedido em 3 passos"**: 3 blocos com ícone + título curto (Escolha,
   Informe onde, A brasa faz o resto) — texto explicativo genérico do fluxo.
9. **FAQ em acordeão** ("Ficou com dúvida?") + selos finais em grade (horário
   de funcionamento, dias de funcionamento, unidades/bairros atendidos,
   retirada grátis, endereço) — funciona como rodapé de confiança.
10. **Sacola** (drawer lateral direito): bloco "Acesse sua conta"
    (Entrar/Cadastrar, fora de escopo — ver ASM-023), lista de itens/estado
    vazio, e um formulário de **checkout em 3 abas dentro do próprio
    drawer**: "1 Pedido" (Nome, WhatsApp, E-mail, Cupom, subtotal/desconto),
    "2 Endereço", "3 Pagamento" — nunca navega para outra URL.

O que é **genérico/estrutural** (vale para qualquer estabelecimento DINE):
hero full-bleed como primeira dobra, barra de oferta fixa dispensável, nav
sticky com atalhos, faixa de selos de confiança condicionada a dado real,
carrossel de destaque antes do cardápio completo, cards com foto grande e
placeholder consistente, e o padrão de checkout em abas dentro da sacola.

O que é **específico da marca Brasa Burger** (não entra na spec): nome,
paleta laranja/preto fixa, fotos dos produtos, texto de copy ("Fogo. Sabor.
Sem atalhos."), FAQ com perguntas fixas de hamburgueria, e o passo-a-passo
"A brasa faz o resto".

## O que já existe no DINE (não recriar)

- `frontend/app/loja/[slug]/page.tsx` — header sticky com nome + status de
  horário + abas de categoria (linhas ~514-567), carrossel de banners reais
  (~569-627, dados do modelo `Banner`), lista de produtos por categoria com
  imagem condicional (~633-670), carrinho lateral fixo no desktop / drawer
  no mobile (~673-755), modal de adicionais/ingredientes (~757-872), modal
  de divisão de conta e avaliação pós-consumo (~874-977) — nenhum desses
  fluxos muda nesta feature, exceto onde uma história desta spec diz o
  contrário.
- `backend/prisma/schema.prisma` — `Estabelecimento` já tem `slug` e
  `configuracoes` (JSON livre, inclui `corPrimaria`, `tempoMedioEntrega`,
  `aceitaDelivery`, `aceitaRetirada`); `Banner` já tem `imagemUrl`, `titulo`,
  `subtitulo`, `cupomCodigo`, `ordem`, `ativo`, `dataInicio`/`dataFim` — a
  fonte de dados do hero e da barra de oferta (US-017, US-018) é este
  modelo, sem migration.
- `var(--brand)` já é injetada via `style` no elemento raiz da loja
  (`corPrimaria` com fallback `#F26B21`) e usada em todos os componentes
  coloridos — o redesenho reaproveita essa variável em vez de qualquer cor
  fixa (ASM-019).
- `obterStatusHorario` (`frontend/lib/horario.ts`) já calcula aberto/fechado
  e o texto de status — reaproveitado no rodapé (US-024) e nos selos
  (US-020, quando aplicável).

## Componentes novos (frontend)

- `HeroSection` — substitui a posição atual do carrossel de banners
  (~569-627); recebe a lista de `banners` já buscada por
  `clienteService.listarBanners`, renderiza full-bleed com CTA que rola até
  `#cardapio`.
- `OfferBar` — barra fixa acima do header, condicionada a existir um banner
  ativo com `cupomCodigo`; estado de "fechada" em `useState` local (não
  persiste entre sessões, ver AC-037).
- `StickyNav` — envolve o header atual, adiciona os atalhos de seção; as
  abas de categoria (`activeCategory`) continuam como estão, só mudam de
  contêiner.
- `TrustBadges` — faixa de selos; consome um novo campo agregado de nota
  média (ver "Backend" abaixo) e `configuracoes.tempoMedioEntrega`; cada
  selo é condicionalmente renderizado (ASM/AC-039 — nunca inventa dado).
- `FeaturedProducts` — carrossel horizontal ("Mais Pedidos"); consome a
  lista de produtos em destaque (fonte depende de Q-005).
- `ProductCard` (extraído do card inline atual, linhas ~638-666) — ganha
  placeholder de imagem (AC-041) e área de imagem maior (AC-042); reusado
  tanto na lista por categoria quanto no `FeaturedProducts`.
- `StoreFooter` — novo, dados de `estabelecimento` (endereço, telefone,
  horário) — não existe hoje (a página termina no cart bar flutuante).

Não há componente de checkout inline na sacola (decidido não construir —
ver Decisão 4 abaixo): `finalizarParaDelivery()` continua chamando
`router.push('/pedido/delivery')` como hoje, sem alteração.

## Backend (leituras novas, sem migration destrutiva)

- Nota média de avaliação por estabelecimento (US-020/ASM-018): não existe
  endpoint público hoje (`avaliacao.controller.ts` é usado internamente);
  precisa de uma rota de leitura agregada nova
  (`GROUP BY estabelecimentoId` sobre `Avaliacao`, médias de
  `notaAtendimento`/`notaComida`, com contagem para aplicar o mínimo de 5
  avaliações de AC-045) — aditivo, sem alterar schema.
- "Mais vendidos" (US-021): consulta agregada sobre itens de pedido por
  produto (aditiva, sem migration) — decidido com o usuário (Q-005) usar
  cálculo automático, não campo manual.

## Decisões de arquitetura

1. **Hero reaproveita `Banner`, não cria um modelo novo.** O modelo já tem
   todos os campos necessários (imagem, título, subtítulo, cupom, ordem,
   vigência); a mudança é só de apresentação (posição/tamanho), preservando
   o CRUD existente em `/admin/banners` (ASM-017).
2. **Paleta 100% dinâmica via `--brand`.** Nenhum componente novo usa cor
   fixa; a referência define só a *estrutura* (onde o laranja aparece), não
   o valor da cor (ASM-019).
3. **Os 3 contextos de fase "catálogo" (mesa, individual presencial,
   delivery) recebem o mesmo topo redesenhado** (hero, barra de oferta, nav,
   selos, destaque) — a diferença de comportamento entre eles continua
   isolada no carrinho/checkout ao final da página, como já é hoje
   (`isDeliveryContext`, `modoDelivery`). A fase "checkin" (tela de
   nome/telefone) não é tocada (ASM-022).
4. **Checkout inline na sacola — decidido não construir (Q-004).** O
   redesenho fica restrito ao topo da loja (hero, barra de oferta, nav,
   selos, destaque, cards); `/pedido/delivery` e `finalizarParaDelivery()`
   permanecem exatamente como estão.
5. **"Mais Pedidos" não força migration.** Cálculo automático (contagem de
   itens vendidos), decidido com o usuário (Q-005) — sem coluna nova em
   `Produto`.
6. **Selo de nota exige volume mínimo.** Decidido com o usuário (Q-006):
   5+ avaliações antes de exibir o selo (AC-045) — evita expor uma média
   calculada sobre poucas avaliações.
