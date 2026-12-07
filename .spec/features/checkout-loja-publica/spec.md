# Spec: Checkout loja publica

> feature: checkout-loja-publica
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

O checkout da loja pública (`frontend/app/loja/[slug]/page.tsx` + `frontend/app/pedido/delivery/page.tsx` + `frontend/app/pedido/acompanhar/page.tsx`) tem hoje 6 lacunas em relação ao fluxo completo desejado pelo dono do produto, descritas em duas jornadas:

**Delivery** (link direto, sem `?mesa=`): abrir loja → carrinho → cupom → finalizar → login/criar conta → pagar → acompanhamento.
**Mesa** (QR Code, `?mesa=<id>`): identificar mesa → loja → carrinho → cupom → finalizar → conta ou nome/telefone → acompanhamento.

Investigação prévia (ver Suposições) confirmou: o backend já tem um sistema completo de conta de cliente com senha (`registrarCliente`/`loginCliente`, JWT escopo `'cliente'`, `clienteAuthMiddleware`) e um gateway de pagamento real por estabelecimento (Mercado Pago, modelo BYOG — cada estabelecimento usa a própria credencial, sem comissão da Dine), mas **nenhum dos dois é exposto na jornada de checkout hoje**: o delivery paga só "na entrega" (declaração de intenção, sem cobrança real) e não pede login; a mesa não oferece login algum e não redireciona para acompanhamento em tempo real após o pedido.

Esta feature fecha essas 6 lacunas: cupom no delivery, redirecionamento da mesa para acompanhamento, conta obrigatória no delivery, login opcional na mesa, pagamento online real (opcional) no delivery, e pagamento online real na mesa (pedido a pedido ou tudo no final).

Não cobre o redesenho visual da loja pública (isso é a feature `loja-online`, já em andamento, escopo de aparência — hero, banners, selos — não de funcionalidade de checkout).

## Histórias

<!-- História de usuário: quem precisa, o que precisa e por quê. -->

### US-042 — Ver o status do pedido em tempo real após finalizar na mesa

Como cliente que acabou de fazer um pedido pela mesa (QR Code), quero ser levado para uma tela de acompanhamento com status em tempo real, para saber quando meu pedido está pronto sem precisar ficar atualizando a página manualmente.

#### AC-069 — Redirecionamento após confirmar pedido na mesa

- **Dado** que o cliente está na loja pública em uma mesa com comanda ativa e finalizou o pedido (`enviarPedido`)
- **Quando** o pedido é criado com sucesso
- **Então** o cliente é redirecionado para `/pedido/acompanhar?comanda=<código>`, que mostra o status do pedido atualizando em tempo real (mesmo comportamento que o fluxo de delivery já usa hoje)

### US-043 — Aplicar cupom de desconto no checkout de delivery

Como cliente fazendo um pedido de delivery, quero poder inserir um código de cupom durante o checkout, para aproveitar descontos do mesmo jeito que já é possível no pedido de mesa.

#### AC-070 — Campo de cupom disponível no checkout de delivery

- **Dado** que o cliente está na etapa de itens/carrinho do checkout de delivery (`/pedido/delivery`)
- **Quando** ele digita um código de cupom válido e aplica
- **Então** o desconto é calculado e exibido no resumo do pedido, e o código é enviado como `cupomCodigo` ao criar o pedido (o endpoint `iniciarPedidoDelivery` já aceita esse campo hoje)

#### AC-071 — Cupom inválido mostra mensagem de erro clara

- **Dado** que o cliente digita um código de cupom inexistente ou expirado
- **Quando** ele tenta aplicar
- **Então** uma mensagem de erro aparece perto do campo (sem travar o checkout), e nenhum desconto é aplicado

### US-044 — Criar conta ou entrar para finalizar um pedido de delivery

Como cliente fazendo um pedido de delivery, quero (ou preciso) entrar na minha conta ou criar uma, para finalizar o pedido — decisão do dono do produto: conta passa a ser obrigatória neste fluxo, deixando de existir o checkout 100% convidado que existe hoje.

#### AC-072 — Etapa de identificação exige conta autenticada

- **Dado** que o cliente chegou na etapa "cliente" do checkout de delivery
- **Quando** a tela é exibida
- **Então** ele só avança para a etapa seguinte depois de entrar com telefone/senha ou criar uma conta nova — não existe mais opção de seguir como convidado sem conta

#### AC-073 — Criar conta durante o checkout

- **Dado** que o cliente escolhe "Criar conta" na etapa de identificação
- **Quando** ele preenche nome, telefone, e-mail e senha e confirma
- **Então** uma conta de cliente é criada (reaproveitando `registrarCliente`, escopo por estabelecimento — ver ASM-039) e ele segue autenticado pelo resto do checkout, com endereços salvos disponíveis em pedidos futuros

#### AC-074 — Entrar com conta já existente

- **Dado** que o cliente já tem conta nesse estabelecimento e escolhe "Entrar"
- **Quando** ele informa telefone e senha corretos
- **Então** ele é autenticado e os dados salvos (nome, endereços) ficam disponíveis para reaproveitar no checkout; se telefone/senha estiverem errados, uma mensagem de erro clara aparece perto do formulário (sem travar a tela)

### US-045 — Entrar na conta durante o check-in da mesa

Como cliente com conta já criada nesse estabelecimento, quero poder entrar direto na mesa em vez de preencher nome e telefone de novo, para pedir mais rápido.

#### AC-075 — Opção "Já tenho conta" no check-in da mesa

- **Dado** que o cliente chega na tela de check-in da mesa (sem comanda ativa)
- **Quando** a tela é exibida
- **Então**, além do formulário de nome + telefone (comanda sem conta, comportamento atual mantido), existe a opção "Já tenho conta / Entrar"

#### AC-076 — Login preenche a comanda automaticamente

- **Dado** que o cliente escolhe "Já tenho conta" e informa telefone/senha corretos
- **Quando** a autenticação é confirmada
- **Então** o sistema usa nome e telefone da conta para abrir a comanda da mesa, sem pedir esses dados de novo no formulário

### US-046 — Pagar o pedido de delivery online, com gateway real

Como cliente fazendo um pedido de delivery, quero poder pagar de verdade (Pix ou cartão) no momento do checkout quando o restaurante aceitar, para não precisar acertar o pagamento na entrega — mas continuar podendo escolher pagar na entrega se preferir.

#### AC-077 — Pagamento online aparece só quando o estabelecimento tem gateway configurado

- **Dado** um estabelecimento com credencial de gateway (Mercado Pago) cadastrada
- **Quando** o cliente chega na etapa de pagamento do checkout de delivery
- **Então** as opções de pagamento online (Pix/cartão via gateway) aparecem junto das opções "na entrega" (dinheiro, máquina física)

#### AC-078 — Checkout aciona o gateway real do estabelecimento

- **Dado** que o cliente escolhe pagar online (Pix ou cartão) e confirma
- **Quando** o pagamento é iniciado
- **Então** o sistema aciona o mesmo serviço de gateway já usado em `/pedido/pagamento` (`gatewayService.iniciarCobranca`, credencial do próprio estabelecimento — sem comissão da Dine), gera a cobrança real (QR Pix ou redirecionamento de cartão) e o pedido só é confirmado como pago depois da confirmação do gateway

#### AC-079 — "Pagar na entrega" continua disponível com gateway configurado

- **Dado** um estabelecimento com gateway configurado
- **Quando** o cliente chega na etapa de pagamento
- **Então** ele ainda pode escolher pagar na entrega (dinheiro/cartão físico) em vez de pagar online — a opção online nunca é obrigatória

#### AC-080 — Pagamento que falha ou é cancelado não perde o pedido

- **Dado** que o cliente iniciou um pagamento online e ele falha, é recusado ou é cancelado no meio do caminho
- **Quando** isso acontece
- **Então** o pedido permanece registrado com status "aguardando pagamento" (não é descartado, e o carrinho/dados preenchidos não se perdem) e o cliente pode tentar pagar de novo sem recomeçar o checkout do zero

#### AC-081 — Sem gateway configurado, só aparece "pagar na entrega"

- **Dado** um estabelecimento sem nenhuma credencial de gateway cadastrada
- **Quando** o cliente chega na etapa de pagamento
- **Então** só as opções "na entrega" aparecem — nenhum erro, nenhuma tela quebrada, nenhuma opção de pagamento online visível

### US-047 — Pagar na mesa, pedido a pedido ou tudo no final, com gateway real

Como cliente pedindo na mesa ao longo do atendimento, quero poder pagar cada pedido assim que ele é feito, ou deixar acumular e pagar tudo de uma vez no final, com pagamento de verdade (Pix ou cartão), para ter flexibilidade de como fechar minha conta — reaproveitando o mesmo `formaPagamento` (`imediato`/`final`) que a comanda já usa hoje.

#### AC-082 — Pagar um pedido específico logo após finalizá-lo

- **Dado** que o cliente vê, na tela de acompanhamento da comanda, um pedido pendente de pagamento com `formaPagamento` `imediato`
- **Quando** ele escolhe pagar esse pedido (Pix ou cartão)
- **Então** o sistema aciona o gateway real passando o `pedidoId` (reaproveitando `cliente.service.ts:iniciarPagamento` / `gatewayService.iniciarCobranca`, já prontos para esse caso), cobrando só o valor daquele pedido

#### AC-083 — Pagar a comanda inteira no final

- **Dado** que o cliente está na tela de acompanhamento da comanda (`/pedido/acompanhar`) com um ou mais pedidos pendentes de pagamento
- **Quando** ele escolhe "Pagar tudo" (Pix ou cartão)
- **Então** o sistema aciona o gateway real sem `pedidoId` (mesmo comportamento que `/pedido/pagamento` já tem hoje), cobrando a soma de todos os pedidos não pagos + taxa de entrega − desconto

#### AC-084 — Sem gateway configurado, mesa também só mostra pagamento manual

- **Dado** um estabelecimento sem credencial de gateway ativa
- **Quando** o cliente chega numa tela de pagamento da mesa (de um pedido ou da comanda inteira)
- **Então** nenhuma opção de pagamento online aparece — mantém o comportamento já existente ("Este estabelecimento não configurou pagamento online. Use o pagamento manual")

## Fora de escopo

- Redesenho visual da loja pública (hero, banners, selos de confiança, nav fixo) — feature separada `loja-online`, escopo de aparência.
- Migrar contas de cliente de "por estabelecimento" para "conta única da plataforma" — decidido com o usuário (Q-011): mantém o isolamento atual (`@@unique([estabelecimentoId, telefone])` no schema), sem mudança de arquitetura multi-tenant nesta feature.
- **"Dividir e Pagar Conta" por número de pessoas com cobrança real via gateway** — decidido com o usuário (Q-017): o modal atual (`PagamentoParcial`, que hoje marca como pago sem cobrar de verdade — comentário no próprio código: "assumimos pago direto neste MVP") continua exatamente como está. Virar uma cobrança real por fração da conta exige uma capacidade nova no backend (valor parcial customizado + controle de saldo restante) que não existe hoje; fica para uma feature futura, com desenho próprio.
- Recuperação de senha ("esqueci minha senha") para conta de cliente final — se não existir hoje, fica para uma feature futura; login/cadastro cobre só o caminho feliz.
- Notificação por e-mail/push de mudança de status de pedido — acompanhamento continua sendo por polling/WebSocket na própria tela, como já existe.
- Conta de cliente com login social (Google/Microsoft) — só e-mail/senha nesta feature; o login social que já existe é do painel administrativo (gestor), não do cliente final.

## Suposições

<!-- O que estamos ASSUMINDO sem confirmação. Status: aberta | confirmada | invalidada -->

| ID | Suposição | Status | Resolução |
|---|---|---|---|
| ASM-035 | O backend já tem toda a infraestrutura de conta de cliente (`registrarCliente`, `loginCliente`, `clienteAuthMiddleware`, JWT escopo `'cliente'`, campo `senha` opcional em `Cliente`) — esta feature só EXPÕE isso no frontend (telas de login/criar conta), sem alterar o contrato do backend | confirmada | investigação de código prévia à escrita desta spec |
| ASM-036 | O redirecionamento da mesa para `/pedido/acompanhar` (US-042) não impede o cliente de voltar à loja e continuar pedindo mais itens na mesma comanda, se quiser — só passa a existir como caminho adicional após finalizar um pedido | aberta | — |
| ASM-037 | A cobrança do gateway no delivery (US-046) usa o MESMO serviço/endpoint já usado em `/pedido/pagamento` (`gatewayService.iniciarCobranca`), sem criar um segundo caminho de integração com o Mercado Pago | confirmada | investigação de código prévia à escrita desta spec |
| ASM-038 | Nem todo estabelecimento terá gateway configurado no curto prazo — por isso "pagar na entrega" continua existindo como opção sempre disponível (AC-079), nunca é substituído | confirmada | decidido com o usuário |
| ASM-039 | A conta de cliente criada no checkout de delivery (US-044) é escopada por estabelecimento (`@@unique([estabelecimentoId, telefone])`), igual ao modelo `Cliente` já existente — não platform-wide | confirmada | decidido com o usuário (Q-011) |
| ASM-040 | "Aguardando pagamento" (AC-080) reaproveita o status de comanda/pedido que já existe no sistema (`aguardando_pagamento`, visto em `pedido.service.ts`) — não cria um status novo no schema | aberta | — |
| ASM-041 | A cobrança por pedido (AC-082) e por comanda inteira (AC-083) na mesa reaproveitam o MESMO endpoint que já existe e já suporta os dois casos (`POST /cliente/pagamento/iniciar`, `cliente.service.ts:iniciarPagamento`, `pedidoId` opcional) — não é preciso endpoint novo, só telas novas que o acionem a partir do fluxo de mesa | confirmada | investigação de código prévia à escrita desta spec |

## Perguntas em aberto

<!-- O que ainda não sabemos. Status: aberta | respondida -->

| ID | Pergunta | Status | Resposta |
|---|---|---|---|
| Q-011 | Contas de cliente devem ser isoladas por estabelecimento (como já é hoje) ou unificadas em uma conta única da plataforma? | respondida | Manter isoladas por estabelecimento — mudar para conta única é decisão maior, fora desta feature |
| Q-012 | Login/criar conta no checkout de delivery deve ser obrigatório para finalizar o pedido, ou o checkout convidado (sem conta) deve continuar existindo? | respondida | Obrigatório — não existe mais checkout 100% convidado no delivery |
| Q-013 | Se o pagamento online falhar ou for cancelado no meio do checkout de delivery, o pedido é descartado ou fica pendente para nova tentativa? | respondida | Fica "aguardando pagamento", cliente pode tentar de novo sem perder o pedido |
| Q-014 | Quando o estabelecimento já tem gateway configurado, pagar online no delivery é obrigatório ou o cliente ainda escolhe entre pagar agora ou na entrega? | respondida | Sempre opcional — "pagar na entrega" nunca é removido |
| Q-015 | No check-in da mesa, ao entrar com login, o cliente ainda confirma nome/telefone num formulário, ou a conta já basta para abrir a comanda? | respondida | Login já basta — nome/telefone vêm da conta, sem pedir de novo (recomendação aceita) |
| Q-016 | O pagamento online real (gateway) deve alcançar também a mesa (pedido a pedido ou tudo no final), ou fica só no delivery? | respondida | Também na mesa, reaproveitando `formaPagamento` (`imediato`/`final`) já existente no schema |
| Q-017 | O "Dividir e Pagar Conta" por número de pessoas deve virar cobrança real (exige valor parcial customizado, capacidade nova no backend) dentro desta feature? | respondida | Não agora — continua com o comportamento atual (`PagamentoParcial`, sem cobrança real); fica para uma feature futura |
