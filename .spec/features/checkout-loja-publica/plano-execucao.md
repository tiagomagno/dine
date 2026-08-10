# Plano de execução — checkout-loja-publica

> gerado por `onp-spec plano` em 2026-08-10 19:08 — NÃO edite à mão;
> mudou tasks.md ou a config? Regenere: `onp-spec plano checkout-loja-publica --sequencial`

## Resumo — o que vai acontecer

- **modo SEQUENCIAL (escolha do usuário)**: 7 tarefa(s) pendente(s), UMA APÓS A OUTRA, na árvore principal
- sem worktrees e sem paralelismo — cada tarefa roda numa janela de contexto limpa, na ordem do tasks.md
- tudo acontece na branch de trabalho `spec/checkout-loja-publica`; levar para a main é decisão sua

## Ordem de execução (uma tarefa após a outra)

| tarefa | título | modelo | esforço |
|---|---|---|---|
| T-023 | Redirecionar mesa para acompanhamento após finalizar pedido | `claude-sonnet-5` | low |
| T-024 | Backend: expor `gatewayConfigurado` nos endpoints públicos de estabelecimento | `claude-sonnet-5` | low |
| T-025 | Cupom de desconto no checkout de delivery | `claude-sonnet-5` | medium |
| T-026 | Login/criar conta obrigatórios no checkout de delivery | `claude-sonnet-5` | high |
| T-027 | Login opcional no check-in da mesa | `claude-sonnet-5` | medium |
| T-028 | Pagamento online real no checkout de delivery | `claude-opus-5` | xhigh |
| T-029 | Pagamento online real na mesa (por pedido ou comanda inteira) | `claude-opus-5` | high |

## Gestão de branches e commits

1. branch de trabalho `spec/checkout-loja-publica` criada do ponto atual (se ainda não existir)
2. as tarefas rodam nela mesma, na ordem — **1 tarefa = 1 commit** (`T-xxx feature: título`), marcada `[concluida]` só com trabalho feito
3. gate final na branch de trabalho: `onp-spec verify checkout-loja-publica` + `onp-spec audit --ci` — **exit 0 ou não está pronto**

## Como executar

### ▶ Execução — Claude Code headless

```bash
bash .spec/features/checkout-loja-publica/executar-tarefas.sh
```

Cada tarefa roda `claude -p` com **janela de contexto limpa**, na árvore principal,
uma após a outra, com `--model` e `--effort` já definidos por tarefa e permissões `acceptEdits`.
Os prompts exatos estão embutidos no script.
Logs: `../onp-worktrees/dine-checkout-loja-publica-logs/`.

### 📣 Acompanhamento — tabela + resumo no chat (a cada 1 min)

O script roda em **background**: o agente AVISA o usuário antes de iniciar e,
enquanto roda, posta no chat a cada ~1 minuto a **tabela de andamento** (qual
tarefa está rodando, qual não está, o que concluiu/falhou) junto com o
**resumo geral de andamento** (escrito por IA; sem IA, o motor resume). Ao
final, o usuário recebe o resumo completo da execução. A qualquer momento:

```bash
onp-spec resumo checkout-loja-publica --tabela   # a tabela de andamento
onp-spec resumo checkout-loja-publica            # o resumo em texto
```

