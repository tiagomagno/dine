# Estado do Projeto — Dine

> Atualizado: 2026-12-06 · Este é o documento de referência para "onde paramos".
> Atualize-o sempre que uma pendência for resolvida ou o escopo mudar.

---

## Resumo

O fluxo principal do produto **já funciona**: a empresa cria mesas e QR Codes,
o cliente lê o QR, cai no cardápio da loja já vinculado à mesa, faz o pedido,
o pedido vai para cozinha/bar em tempo real, passa pelas etapas
(recebido → aprovado pelo garçom → em preparo → pronto → entregue) e a conta é
fechada **na casa** pelo garçom/caixa.

Para publicar rápido, os módulos que cresceram além do MVP foram **desligados
por feature flag** (o código continua no repositório — ver
[ADR-008](adr/ADR-008-escopo-lancamento-feature-flags.md)).

---

## Escopo do lançamento

| Área | Situação |
|------|----------|
| Pedidos, Cardápio, Mesas e QR Code | ✅ Núcleo |
| Garçom (aprovar pedido, ver comanda, fechar) | ✅ Núcleo |
| Cozinha / Bar / Sobremesas (KDS) | ✅ Núcleo |
| Caixa (pagamento na casa, fechamento) | ✅ Núcleo |
| Usuários, Relatórios, Configurações, Dashboard | ✅ Núcleo |
| Reservas | ✅ Ligado (flag `reservas`) |
| Fila de Espera | ✅ Ligado (flag `fila_espera`) |
| Delivery, entregadores, expedição, áreas de entrega | ⏸️ Desligado (flag `delivery`) |
| CRM, cupons, campanhas, avaliações, automações | ⏸️ Desligado (flag `relacionamento`) |
| Canais externos (iFood etc.) | ⏸️ Desligado (flag `omnichannel`) |
| Pagamento online pelo cliente (gateway BYOG, "Dividir e pagar") | ⏸️ Desligado (flag `pagamentos_online`) |
| Multi-loja | ⏸️ Desligado (flag `multi_loja`) |
| Assinatura da plataforma (cobrança recorrente) | ⏸️ Stand-by (ver abaixo) |

As flags são globais e ficam em `/superadmin/configuracoes`. Um registro já
gravado na tabela `feature_flags` vale mais que o padrão: **confira o painel do
superadmin em produção** (no banco local havia `reservas = false` gravado).

---

## Modelo de pagamento

- **Conta do cliente:** paga no estabelecimento (garçom/caixa). O app do cliente
  mostra o total consumido e a orientação "chame o garçom". Não há pagamento
  online no lançamento.
- **Assinatura da plataforma:** é o único pagamento online previsto — o
  estabelecimento paga a mensalidade ao Dine.

## Assinatura (stand-by)

- A integração Stripe foi **removida** (commit `3fb088f`).
  `POST /api/assinaturas/assinar` responde erro.
- **Nada bloqueia** um estabelecimento inadimplente: o status
  (`trialing`, `past_due`...) existe em `Assinatura`, mas não é verificado.
- Provedor em avaliação: **Asaas** (favorito para recorrência PIX/boleto/cartão
  no Brasil) × **Mercado Pago**. Decisão pendente do responsável pelo produto.
- Quando o provedor for escolhido: checkout recorrente, webhook de confirmação,
  regra de trial e bloqueio/aviso por inadimplência. As colunas
  `stripePriceId`/`stripeSubscriptionId` podem ser reaproveitadas ou trocadas
  numa migration própria.

---

## Pendências antes de publicar

### Regras de negócio (aguardando definição)
1. **Troca de mesa.** Hoje não existe: a comanda não pode ser movida para outra
   mesa. Falta decidir se o garçom move a comanda inteira (com os pedidos) ou se
   o cliente faz isso lendo o novo QR, e o que acontece se a mesa nova já tiver
   comanda aberta (juntar ou manter separadas).
2. **Entrar numa comanda aberta.** Quem lê o QR de uma mesa com comanda ativa
   entra nela sem confirmação — definir se precisa de aprovação/código.
3. **"Pedir a conta" / recibo.** O app do cliente mostra o total; falta o
   botão de pedir a conta e o extrato/recibo final.

### Bloqueante
0. **Redis obrigatório.** O middleware de autenticação consulta a blacklist de
   tokens no Redis e, sem conexão, a requisição fica esperando para sempre
   (`maxRetriesPerRequest: null` em `config/redis.ts`). Sem Redis o painel
   inteiro trava. Confirmar se a produção (Coolify) tem Redis e `REDIS_URL`;
   decidir se o sistema deve continuar funcionando quando o Redis cair.

### Encontrados na simulação de cadastro (2026-12-06)
Relatório completo: [relatorios/2026-12-06-simulacao-cadastro/](relatorios/2026-12-06-simulacao-cadastro/relatorio-simulacao-cadastro.pdf).
Já corrigidos: tela do garçom quebrando, cores invisíveis do caixa/reservas/fila
(escala `primary-*` no Tailwind) e registro manual de pagamento no caixa (403).
Ainda abertos, em ordem de prioridade:
- **Limite de requisições** (150 / 15 min por IP em `app.ts`) estoura com uma
  única tela de cozinha; num restaurante todos os aparelhos saem pelo mesmo IP.
  Hoje a tela mostra "0 pedidos" em vez de erro.
- **Nenhuma assinatura/trial é criada** no cadastro (site promete 15 dias grátis).
- **Link da loja gerado com o nome da pessoa** (campo "Nome completo" do
  cadastro) e não muda quando o assistente troca o nome; os QR dependem dele.
- Total da comanda aparece **R$ 0.00** no cartão da tela do garçom.
- Pedido do cliente pode ser enviado por toque duplo (sem confirmação); cliente
  não vê status nem consegue chamar o garçom.
- Dashboard "Hoje" zerado com vendas no dia; formulário de contato da landing
  não envia nada; landing promete recursos desligados.

### Segurança
4. As rotas `/api/comandas` são **públicas**, inclusive listar comandas ativas
   e `PATCH /api/comandas/:id/status`. Precisam de autenticação/escopo.
5. Comanda individual (sem mesa) não fica salva no navegador.

### Operação
6. Configurações do estabelecimento ainda mostram o toggle de delivery mesmo
   com a flag `delivery` desligada (a loja ignora, mas confunde o gestor).
7. A landing page (`frontend/app/page.tsx`) anuncia delivery, CRM e cupons nos
   planos — ajustar o texto ao escopo do lançamento.
8. Deploy: produção roda em VPS com Coolify. Conferir variáveis de ambiente
   (`DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, `FRONTEND_URL`, `CORS_ORIGIN`,
   `NEXT_PUBLIC_API_URL`), rodar `prisma migrate deploy` e conferir as flags
   no superadmin.

---

## Rodando localmente

Ver [development/setup.md](development/setup.md). Resumo: PostgreSQL em
`localhost:5432`, `pnpm install` na raiz, backend em `:3001`, frontend em
`:3000`.

---

## Histórico recente

| Data | O que mudou |
|------|-------------|
| 2026-12-06 | Simulação de cadastro de empresa (relatório em `relatorios/`); correções: tela do garçom, cores do caixa/reservas/fila, pagamento manual no caixa liberado da flag `pagamentos_online`. |
| 2026-12-06 | Módulos fora do MVP desligados por feature flag (reservas/fila ligados); correção da conexão local com o banco (Prisma 7 + dotenv); Jest passa a ignorar `dist/`; documentação revisada (Postgres, escopo, arquivo histórico). |
| 2026-10 | Stripe removido; Prisma 5 → 7; workspace pnpm; next-pwa → Serwist. |
| 2026 | Migração MySQL → PostgreSQL ([ADR-007](adr/ADR-007-migracao-postgresql.md)). |
