# ADR-008: Escopo de lançamento via feature flags

**Status:** Aceito
**Data:** 2026-12-06

---

## Contexto

O produto cresceu bem além do MVP (delivery, entregadores, CRM, cupons,
campanhas, automações, canais externos, pagamentos online, multi-loja). Para
publicar rápido, o lançamento deve conter só o fluxo de mesa: QR Code →
cardápio → pedido → cozinha/bar → garçom → fechamento da conta **na casa**.

## Decisão

Desligar os módulos extras por **feature flags globais** (tabela
`feature_flags`, painel `/superadmin/configuracoes`), em vez de apagar código.

| Flag | Cobre | Padrão |
|------|-------|--------|
| `reservas` | Reservas | ligado |
| `fila_espera` | Fila de espera | ligado |
| `delivery` | Entregadores, corridas, expedição, áreas de entrega, modo delivery da loja | desligado |
| `relacionamento` | CRM, cupons, campanhas, avaliações, automações | desligado |
| `omnichannel` | Canais externos (iFood etc.) | desligado |
| `pagamentos_online` | Gateway BYOG, webhook de transações, pagamentos parciais / "Dividir e pagar" no app do cliente | desligado |
| `multi_loja` | Vários estabelecimentos por conta | desligado |

Fora das flags (sempre ligado): Pedidos, Cardápio, Mesas/QR Code, Garçom,
Cozinha/Bar/Sobremesas, Caixa, Usuários, Relatórios, Configurações.

Onde é aplicado:
- Backend: `services/featureFlag.service.ts` (chaves e padrões) e
  `requireFeature()` montado em `routes/index.ts` — rota de módulo desligado
  responde 403. `GET /api/features/publico` expõe as flags (sem login) para a loja.
- Frontend: `lib/features.ts` (espelho das chaves, padrões e mapa rota → flag),
  menu do painel e loja pública (`app/loja/[slug]`).

## Consequências

- O registro **manual** de pagamento no caixa (`/api/transacoes`) é núcleo e
  fica fora da flag; só o webhook do gateway (`/transacoes/webhook/:provedor`)
  depende de `pagamentos_online`. (Na primeira versão desta decisão a rota
  inteira foi bloqueada, o que quebrou o caixa — corrigido em 2026-12-06.)

- Reverter é só religar a flag no superadmin; o código continua no repositório.
- Um registro já existente em `feature_flags` sobrepõe o padrão. Em um banco
  que tenha `reservas = false` gravado, é preciso religar pelo superadmin.
- Chaves antigas (`garcom`, `producao`, `gestao`) deixaram de existir; registros
  com essas chaves são ignorados.
