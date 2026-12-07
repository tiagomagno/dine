# Plano de execução — cadastro-estabelecimento

> gerado por `onp-spec plano` em 2026-08-05 23:52 — NÃO edite à mão;
> mudou tasks.md ou a config? Regenere: `onp-spec plano cadastro-estabelecimento`

## Resumo — o que vai acontecer

- **8 tarefa(s) pendente(s)**: 8 em 2 faixa(s) paralela(s) + 0 sequencial(is)
- **1 faixa = 1 worktree + 1 branch + 1 janela de contexto limpa** — faixas não compartilham nenhum arquivo entre si
- prefere outra seleção ou uma após a outra? Regenere com `onp-spec plano cadastro-estabelecimento --paralelizar T-xxx,T-yyy` ou `--sequencial`
- tudo acontece na branch de trabalho `spec/cadastro-estabelecimento`; levar para a main é decisão sua

## Faixas e ondas

### Onda 1 — faixa-1 ∥ faixa-2

#### faixa-1 — branch `spec/cadastro-estabelecimento-faixa-1` — worktree `../onp-worktrees/dine-cadastro-estabelecimento-faixa-1`

| tarefa | título | modelo | esforço | arquivos |
|---|---|---|---|---|
| T-015 | Backend: novos campos em `configuracoes` (redes sociais, tipo de negócio, horário de feriado) | `claude-sonnet-5` | medium | `backend/src/services/auth.service.ts`, `backend/src/utils/horario.ts` |

#### faixa-2 — branch `spec/cadastro-estabelecimento-faixa-2` — worktree `../onp-worktrees/dine-cadastro-estabelecimento-faixa-2`

| tarefa | título | modelo | esforço | arquivos |
|---|---|---|---|---|
| T-016 | Frontend: extrair `StepNavigation` (sidebar de etapas) e layout de duas colunas | `claude-sonnet-5` | high | `frontend/components/onboarding/StepNavigation.tsx`, `frontend/app/boas-vindas/page.tsx` |
| T-017 | Frontend: Dados do Negócio — Nome Fantasia/Razão Social lado a lado, Telefone/WhatsApp obrigatório, Redes Sociais | `claude-sonnet-5` | medium | `frontend/app/boas-vindas/page.tsx` |
| T-018 | Frontend: CEP obrigatório, busca automática e campos derivados compactos | `claude-sonnet-5` | medium | `frontend/app/boas-vindas/page.tsx` |
| T-019 | Frontend: remover etapa "Responsável", wizard vira 4 etapas | `claude-sonnet-5` | low | `frontend/app/boas-vindas/page.tsx` |
| T-020 | Frontend: seletor de tipo de negócio em cards (presets) na etapa Operação | `claude-sonnet-5` | medium | `frontend/app/boas-vindas/page.tsx` |
| T-021 | Frontend: categoria "Feriados" no horário de funcionamento | `claude-sonnet-5` | low | `frontend/app/boas-vindas/page.tsx` |
| T-022 | Frontend: correção visual dos selects de horário | `claude-sonnet-5` | low | `frontend/app/boas-vindas/page.tsx` |

## Gestão de branches e commits

1. branch de trabalho `spec/cadastro-estabelecimento` criada do ponto atual (se ainda não existir)
2. cada faixa nasce dela como branch própria e roda no seu worktree — **1 tarefa = 1 commit** (`T-xxx feature: título`)
3. terminou a onda → merge `--no-ff` de cada faixa de volta, na ordem; conflito interrompe a faixa e pede resolução humana
4. faixa mesclada → worktree removido, branch apagada, tarefa marcada `[concluida]` no tasks.md
5. gate final na branch de trabalho: `onp-spec verify cadastro-estabelecimento` + `onp-spec audit --ci` — **exit 0 ou não está pronto**

## Como executar

### ▶ Execução — Claude Code headless

```bash
bash .spec/features/cadastro-estabelecimento/executar-tarefas.sh
```

Cada faixa roda `claude -p` com **janela de contexto limpa**, no seu worktree, com
`--model` e `--effort` já definidos por tarefa e permissões `acceptEdits`. Os prompts exatos estão
embutidos no script — quer rodar uma faixa na mão, é só copiá-los de lá.
Logs: `../onp-worktrees/dine-cadastro-estabelecimento-logs/`.

### 📣 Acompanhamento — tabela + resumo no chat (a cada 1 min)

O script roda em **background**: o agente AVISA o usuário antes de iniciar e,
enquanto roda, posta no chat a cada ~1 minuto a **tabela de andamento** (qual
tarefa está rodando, qual não está, o que concluiu/falhou) junto com o
**resumo geral de andamento** (escrito por IA; sem IA, o motor resume). Ao
final, o usuário recebe o resumo completo da execução. A qualquer momento:

```bash
onp-spec resumo cadastro-estabelecimento --tabela   # a tabela de andamento
onp-spec resumo cadastro-estabelecimento            # o resumo em texto
```

