# Design: Checkout loja publica

> feature: checkout-loja-publica

## Correção em relação à spec.md

A investigação técnica encontrou uma imprecisão no texto da spec: o login de
cliente final (`Cliente` model, `registrarCliente`/`loginCliente`) é
identificado por **telefone**, não por e-mail — o e-mail existe no modelo mas
nunca é usado como chave de busca/login (`prisma.cliente.findFirst({ where:
{ estabelecimentoId, telefone } })` em `cliente.service.ts:220` e `:364`).
AC-072/AC-073/AC-074 (spec.md) dizem "e-mail e senha" — o campo real usado
para identificar a conta é **telefone e senha**. Ajustar a spec para
"telefone e senha" antes de escrever tarefas (ver Suposição ASM-042).

## Arquitetura geral

Nenhuma das 6 histórias exige nova infraestrutura de auth ou pagamento — o
backend já tem quase tudo pronto (conta de cliente com senha opcional,
gateway BYOG com suporte a cobrança por pedido OU por comanda inteira,
`formaPagamento` já no schema). O trabalho é, em ordem de tamanho:

1. **Fiação pura de frontend** (US-042, US-043): sem mudança de backend.
2. **UI nova sobre endpoint já pronto** (US-044, US-045): backend já faz tudo
   certo (registrar-ou-logar atômico, com senha opcional/obrigatória
   conforme a conta), só falta a tela.
3. **UI nova + 1 campo novo de leitura no backend** (US-046, US-047):
   reaproveita o gateway já usado em `/pedido/pagamento`, mas precisa que o
   frontend saiba ANTES se o estabelecimento tem gateway configurado — hoje
   isso só é descoberto ao tentar cobrar (erro tardio). Requer expor um
   booleano novo (`gatewayConfigurado`) nos endpoints públicos de
   estabelecimento — sem expor a credencial em si.

## US-042 — Redirecionar mesa para acompanhamento

**Arquivo:** `frontend/app/loja/[slug]/page.tsx`, função `enviarPedido()`.

Depois que `clienteService.criarPedido(...)` retorna com sucesso, hoje o
código só limpa o carrinho e recarrega a comanda in-page. Adicionar
`router.push(\`/pedido/acompanhar?comanda=${comanda.codigo}\`)` ao final do
caminho de sucesso. Nenhuma mudança de backend.

## US-043 — Cupom no checkout de delivery

**Arquivo:** `frontend/app/pedido/delivery/page.tsx`.

O componente `CartFooter` de `loja/[slug]/page.tsx` já tem toda a lógica de
cupom (`cupomInput`, `cupomAplicado`, `aplicarCupom()` via
`clienteService.validarCupom`) — mas ela só roda quando `comanda` existe, e
no delivery a comanda só nasce depois de `iniciarPedidoDelivery`. Solução:
replicar o mesmo padrão (input + `validarCupom`, chamado com
`estabelecimentoId` em vez de `comanda.id`, já que `validarCupom` recebe o
estabelecimento — conferir assinatura exata na tarefa) na etapa `'itens'` de
`/pedido/delivery`, guardando `cupomAplicado` em estado local e enviando
`cupomCodigo: cupomAplicado?.codigo` dentro do payload de
`iniciarPedidoDelivery` (campo que o endpoint já aceita). Sem mudança de
backend.

## US-044 — Conta obrigatória no checkout de delivery

**Arquivos:** `frontend/app/pedido/delivery/page.tsx` (etapa `'cliente'`).

O backend já faz tudo certo dentro da própria criação do pedido
(`cliente.service.ts:iniciarPedidoDelivery`, dentro da transação, linhas
362-398): busca cliente por telefone; se existe E tem senha, exige senha
correta (`UnauthorizedError` se errada/ausente); se não existe, cria (com
senha se enviada). **Hoje o frontend nunca envia `senha`**, então toda
conta criada por aqui é sem senha — por isso o "cadastro" atual sempre
passa direto (nunca há conflito de senha).

Mudança de frontend: a etapa `'cliente'` passa a ter dois modos —
**Entrar** (telefone + senha) e **Criar conta** (nome + telefone + e-mail
opcional + senha, mínimo 6 caracteres — mesma regra do backend,
`registrarClienteSchema`). Em vez de criar um novo endpoint de
"pré-validação", a forma mais simples de manter a atomicidade que o backend
já garante é: o botão "Continuar" desta etapa chama
`POST /api/cliente/delivery/login` (`loginClienteDeliverySchema`, já aceita
telefone+senha) só para VALIDAR a senha antes de avançar — se a conta não
existir ainda, o backend responde 404 ("Cliente não encontrado... faça seu
primeiro pedido") e a tela troca automaticamente para o modo "Criar conta"
com o telefone já preenchido. A senha then viaja de novo dentro do payload
final de `iniciarPedidoDelivery` (que já revalida) — sem gambiarra de
token client-side para uma sessão tão curta.

**Efeito colateral a registrar**: contas criadas ANTES desta feature (sem
senha) vão pedir senha na primeira vez que o cliente voltar depois dela —
ver ASM-043.

## US-045 — Login opcional no check-in da mesa

**Arquivo:** `frontend/app/loja/[slug]/page.tsx`, fase `'checkin'`.

`criarComandaClienteSchema` (backend) **já aceita** `clienteId` opcional
(campo já existe, hoje nunca enviado pelo frontend) e `formaPagamento`
opcional. Mudança de frontend: adicionar um link "Já tenho conta / Entrar"
na tela de check-in que abre um mini-formulário (telefone + senha),chama
`POST /api/cliente/delivery/login` (mesmo endpoint de US-044 — reaproveitado
aqui mesmo fora do contexto delivery, já que é genérico por telefone) e, se
válido, preenche `nomeCliente`/`telefoneCliente` automaticamente e envia
`clienteId: cliente.id` junto no `criarComanda()` — pulando a digitação
manual. Sem mudança de backend.

## US-046 — Pagamento online real no delivery

**Arquivos:** `frontend/app/pedido/delivery/page.tsx` (etapa `'pagamento'`);
`backend/src/routes/cardapio.routes.ts` (`GET /estabelecimento/:id` e
`GET /loja/:slug`).

1. **Backend — 1 campo novo, só leitura**: adicionar um booleano
   `gatewayConfigurado` na resposta de `GET /api/cardapio/estabelecimento/:id`
   e `GET /api/cardapio/loja/:slug`, calculado com a mesma checagem que
   `iniciarPagamento` já faz (`prisma.credencialGateway.findFirst({ where:
   { estabelecimentoId, provedor: 'mercadopago', ativo: true } })`), sem
   nunca incluir a credencial em si na resposta pública.
2. **Frontend**: quando `gatewayConfigurado === true`, a etapa de pagamento
   mostra Pix/cartão como opções adicionais às já existentes ("na entrega").
   Ao escolher uma delas, em vez de só gravar a etiqueta e enviar o pedido,
   o fluxo passa a ser: 1) criar o pedido via `iniciarPedidoDelivery` com
   status inicial `aguardando_pagamento` (o schema `Pedido.status` já tem
   esse valor, usado em `pedido.service.ts` — ver ASM-046); 2) chamar
   `gatewayService.iniciarCobranca({ comandaCodigo, metodo })` (sem
   `pedidoId` — cobra a comanda inteira, que no delivery tem 1 único pedido);
   3) reaproveitar os componentes `PainelPix`/`PainelCartao` já existentes em
   `/pedido/pagamento/page.tsx` (extrair para componente compartilhado ou
   redirecionar para essa mesma página passando `?comanda=`) para mostrar
   QR/redirect e fazer polling do status.
3. Falha/cancelamento: o pedido já existe como `aguardando_pagamento` — o
   cliente cai numa tela com "Tentar pagamento novamente" (reaciona o passo
   2) sem recriar o pedido.

## US-047 — Pagamento online real na mesa (por pedido ou comanda)

**Arquivos:** `frontend/app/pedido/acompanhar/page.tsx` (lista de pedidos da
comanda); `frontend/app/pedido/pagamento/page.tsx` (aceitar `pedidoId`
opcional).

1. `/pedido/pagamento` hoje só lê `?comanda=` e sempre cobra o valor total
   da comanda (`carregarComanda` + `comanda.totalEstimado`). Estender para
   ler também `?pedido=<id>` opcional: quando presente, passa
   `pedidoId` para `gatewayService.iniciarCobranca` (o backend,
   `cliente.service.ts:iniciarPagamento`, já sabe cobrar só aquele pedido —
   linha 578-582) e o polling passa a checar o status daquele PEDIDO
   específico (`pago`) em vez do status da comanda inteira.
2. Em `/pedido/acompanhar`, cada pedido pendente de pagamento na lista ganha
   um botão "Pagar agora" → `/pedido/pagamento?comanda=<codigo>&pedido=<id>`
   (cobrança imediata) — e um botão fixo no rodapé "Pagar tudo" →
   `/pedido/pagamento?comanda=<codigo>` (cobrança final, comportamento já
   existente hoje, sem mudança).
3. Botões de pagamento online só aparecem se `gatewayConfigurado` (mesmo
   campo novo de US-046) vier `true` na resposta do estabelecimento —
   `/pedido/acompanhar` hoje não carrega dados do estabelecimento, precisa
   buscar via `GET /api/cardapio/estabelecimento/:id` usando o
   `estabelecimentoId` que já vem dentro da resposta de
   `GET /comandas/codigo/:codigo` (mesmo campo que a correção de link
   anterior desta sessão já usa).
4. O modal "Dividir e Pagar Conta" (split por pessoas, `PagamentoParcial`)
   continua existindo, sem alteração — fora de escopo (ver spec.md).

## Suposições

| ID | Suposição | Status | Resolução |
|---|---|---|---|
| ASM-042 | A spec.md dizia "e-mail e senha" para login/criar conta (AC-072/073/074); o campo real de identificação é telefone — a spec deve ser corrigida antes das tarefas | confirmada | investigação de código, ver "Correção" acima |
| ASM-043 | Contas de cliente criadas antes desta feature (sem senha) vão passar a exigir senha na primeira volta do cliente após o deploy — não há migração de dados nem senha temporária gerada; o cliente simplesmente cria uma senha nova nesse primeiro acesso pós-feature (mesmo fluxo de "conta existe sem senha" que o backend já trata) | confirmada | decidido com o usuário |
| ASM-044 | `validarCupom` (usado hoje em `loja/[slug]/page.tsx`) aceita `estabelecimentoId` diretamente, sem exigir uma `comanda` já criada — precisa confirmar a assinatura exata do serviço/endpoint na tarefa de implementação | aberta | — |
| ASM-045 | O campo novo `gatewayConfigurado` é seguro de expor publicamente (não vaza nenhum dado sensível, só um booleano derivado de "existe credencial ativa?") | confirmada | mesma checagem que `iniciarPagamento` já faz hoje, só sem retornar a credencial |
| ASM-046 | O status `aguardando_pagamento` já existe em `Pedido.status` (visto em `pedido.service.ts` e usado em `transacao.service.ts:_propagarPagamentoParaPedidos`) e pode ser reaproveitado como estado inicial de um pedido de delivery com pagamento online pendente | aberta | — |

## Perguntas em aberto

Nenhuma nova — todas as decisões de produto já foram tomadas na fase de
Especificar (ver spec.md). As suposições acima são technical, resolvidas na
fase de Tarefas/Execução, não pelo dono do produto.
