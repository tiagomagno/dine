#!/usr/bin/env bash
# executar-tarefas.sh — gerado por `onp-spec plano checkout-loja-publica` em 2026-08-10 19:08
# NÃO edite à mão: mudou tasks.md ou a config, regenere o plano.
#
# uso:
#   bash executar-tarefas.sh                  tudo (ondas → sequenciais → gate)
#   bash executar-tarefas.sh --faixa <id>     reexecuta UMA faixa (+ merge + gate)
#   bash executar-tarefas.sh --seq <T-xxx>    reexecuta UMA tarefa sequencial
#   bash executar-tarefas.sh --gate           só o gate (verify + audit)
#   bash executar-tarefas.sh --listar         mostra faixas, tarefas e estados
#   (acrescente --sem-gate para não rodar o gate ao final)
#
# resumo do que está rolando, a qualquer momento: onp-spec resumo checkout-loja-publica
set -u
set -o pipefail

RUN_ID='dine-checkout-loja-publica-msnluj7t'
FEATURE='checkout-loja-publica'
BASE_BRANCH='spec/checkout-loja-publica'
ENGINE='C:\Users\Tiago Magno\.claude\skills\onp-spec-driven\scripts\onp-spec.mjs'
CLAUDE_FLAGS=(--permission-mode acceptEdits --allowedTools 'Bash(git add:*),Bash(git commit:*),Bash(git status:*),Bash(git diff:*),Bash(git log:*),Bash(node:*)')
STREAM_FLAGS=(--output-format stream-json --verbose)
FALHAS=""
COM_GATE=1
RESUMO_MODEL='claude-haiku-4-5'
RESUMO_PID=""

verde()    { printf '\033[32m%s\033[0m\n' "$*"; }
vermelho() { printf '\033[31m%s\033[0m\n' "$*"; }
amarelo()  { printf '\033[33m%s\033[0m\n' "$*"; }
info()     { printf '· %s\n' "$*"; }
falhar()   { vermelho "✘ $*"; exit 1; }

# eventos vão para o ledger GLOBAL (~/.onp-spec/painel/ledger.jsonl):
# um arquivo para todos os projetos, é o que o onp-spec resumo lê
evento() { node "$ENGINE" evento --run "$RUN_ID" "$@" >/dev/null 2>&1 || true; }

# ── ambiente (todos os modos passam por aqui) ────────────────────────
preparar_ambiente() {
  command -v git >/dev/null 2>&1 || falhar "git não encontrado"
  command -v node >/dev/null 2>&1 || falhar "node não encontrado"
  command -v claude >/dev/null 2>&1 || falhar "Claude Code CLI (claude) não encontrado — instale-o ou siga o modo manual em plano-execucao.md"
  TOPLEVEL=$(git rev-parse --show-toplevel 2>/dev/null) || falhar "fora de um repositório git"
  cd "$TOPLEVEL" || exit 1
  # artefatos recém-gerados pelo `onp-spec plano` são sujeira esperada:
  # se forem a ÚNICA sujeira, o script mesmo commita; qualquer outra, aborta
  if [ -n "$(git status --porcelain)" ]; then
    if [ -z "$(git status --porcelain | grep -v -e 'plano-execucao\.' -e 'plano\.json' -e 'executar-tarefas\.sh')" ]; then
      git add -A
      git commit -q -m "plano de execução: $FEATURE (artefatos gerados)"
      info "artefatos do plano commitados"
    else
      falhar "árvore suja além dos artefatos do plano — commite ou faça git stash antes (os worktrees partem do último commit)"
    fi
  fi
  git ls-files --error-unmatch -- '.spec/features/checkout-loja-publica/spec.md' >/dev/null 2>&1 || falhar "spec.md não está commitada — os worktrees das faixas precisam dela no git"
  ATUAL=$(git rev-parse --abbrev-ref HEAD)
  [ "$ATUAL" != "HEAD" ] || falhar "HEAD destacado — troque para uma branch"
  if [ "$ATUAL" != "$BASE_BRANCH" ]; then
    if git show-ref --verify --quiet "refs/heads/$BASE_BRANCH"; then
      git checkout -q "$BASE_BRANCH" || falhar "não consegui trocar para $BASE_BRANCH"
    else
      git checkout -q -b "$BASE_BRANCH" || falhar "não consegui criar $BASE_BRANCH"
    fi
    info "branch de trabalho: $BASE_BRANCH (a partir de $ATUAL)"
  fi
  git worktree prune
  LOG_DIR="$(dirname "$TOPLEVEL")/onp-worktrees/dine-checkout-loja-publica-logs"
  WT_BASE="$(dirname "$TOPLEVEL")/onp-worktrees/dine-checkout-loja-publica"
  STREAMS_DIR="${ONP_SPEC_HOME:-$HOME/.onp-spec}/painel/streams/$RUN_ID"
  mkdir -p "$LOG_DIR" "$STREAMS_DIR"
}

# worktree limpo mesmo depois de uma tentativa que falhou
preparar_worktree() { # $1=faixa $2=branch $3=worktree
  git worktree prune
  if [ -e "$3" ]; then git worktree remove --force "$3" >/dev/null 2>&1; rm -rf "$3"; fi
  if git show-ref --verify --quiet "refs/heads/$2"; then git branch -D "$2" >/dev/null 2>&1; fi
  git worktree add "$3" -b "$2" >/dev/null 2>&1 || { vermelho "✘ não consegui criar o worktree de $1 em $3"; return 1; }
}

tentativa() { # $1=faixa — conta reexecuções (vai para o ledger)
  local arq="$LOG_DIR/.tentativa-$1"
  local n=1
  [ -f "$arq" ] && n=$(( $(cat "$arq") + 1 ))
  printf "%s" "$n" > "$arq"
  printf "%s" "$n"
}

# uma tarefa = uma sessão claude headless com contexto limpo.
# o JSONL da sessão vira o stream da tarefa no ledger
rodar_tarefa() { # $1=escopo(faixa|seq) $2=T-xxx $3=prompt $4=modelo $5=esforço
  local chave="$1--$2"
  local stream="$STREAMS_DIR/$chave.jsonl"
  evento --tipo tarefa --tarefa "$2" --faixa "$1" --estado executando --stream "$chave"
  info "$2 — claude -p ($4 · $5) · stream: $chave"
  if claude -p "$3" --model "$4" --effort "$5" "${STREAM_FLAGS[@]}" "${CLAUDE_FLAGS[@]}" > "$stream" 2>>"$LOG_DIR/$1.log"; then
    evento --tipo tarefa --tarefa "$2" --faixa "$1" --estado concluida --stream "$chave"
    node "$ENGINE" stream-resumo "$RUN_ID" "$chave" 2>/dev/null || true
    return 0
  fi
  evento --tipo tarefa --tarefa "$2" --faixa "$1" --estado falhou --stream "$chave"
  node "$ENGINE" stream-resumo "$RUN_ID" "$chave" 2>/dev/null || true
  return 1
}

mesclar_faixa() { # $1=faixa $2=branch $3=worktree $4=exit-da-faixa
  if [ "$4" -ne 0 ]; then
    evento --tipo faixa --faixa "$1" --estado falhou
    vermelho "✘ $1 falhou (log: $LOG_DIR/$1.log) — worktree mantido para inspeção: $3"
    amarelo "  reexecute só ela: bash .spec/features/checkout-loja-publica/executar-tarefas.sh --faixa $1"
    FALHAS="$FALHAS $1"; return 1
  fi
  evento --tipo faixa --faixa "$1" --estado mesclando
  if git merge --no-ff "$2" -m "merge $1 ($FEATURE)"; then
    git worktree remove --force "$3" >/dev/null 2>&1
    git branch -d "$2" >/dev/null 2>&1
    evento --tipo faixa --faixa "$1" --estado mesclada
    verde "✔ $1 mesclada em $BASE_BRANCH"
  else
    git merge --abort >/dev/null 2>&1
    evento --tipo faixa --faixa "$1" --estado conflito
    vermelho "✘ conflito ao mesclar $1 — resolva na mão: git merge $2 (worktree mantido: $3)"
    FALHAS="$FALHAS $1"; return 1
  fi
}

marcar_concluidas() { # $@=T-xxx
  for t in "$@"; do node "$ENGINE" tarefa "$FEATURE" "$t" concluida >/dev/null || true; done
}

# ── resumo geral de andamento: 1/min enquanto a execução roda ─────────
# escrito por IA (claude -p, sem ferramentas) com fallback do motor; vai
# para o terminal e para o ledger — o agente repassa o texto no chat.
gerar_resumo() {
  local ctx ia
  ctx=$(node "$ENGINE" resumo "$FEATURE" --contexto 2>/dev/null) || ctx=""
  [ -n "$ctx" ] || return 0
  ia=$(claude -p "Você narra, para o dono do produto, uma execução de tarefas de código em andamento. Estado mecânico:

$ctx

Escreva o RESUMO GERAL DE ANDAMENTO: um parágrafo único de 2 a 4 frases, em português simples, dizendo o que está acontecendo agora, o que já terminou, o que falhou e se o usuário precisa agir. Sem markdown, sem listas." --model "$RESUMO_MODEL" 2>/dev/null)
  if [ -n "$ia" ]; then
    node "$ENGINE" resumo "$FEATURE" --gravar --origem ia --texto "$ia" >/dev/null 2>&1 || true
    printf '\n📣 resumo (IA): %s\n' "$ia"
  else
    node "$ENGINE" resumo "$FEATURE" --gravar >/dev/null 2>&1 || true
    printf '\n📣 resumo: %s\n' "$(node "$ENGINE" resumo "$FEATURE" 2>/dev/null)"
  fi
}

# mata o loop E o sleep filho — senão o sleep herda o stdout e quem chamou
# o script via pipe fica esperando EOF por até 60s depois do exit
parar_resumos() {
  [ -n "$RESUMO_PID" ] || return 0
  command -v pkill >/dev/null 2>&1 && pkill -P "$RESUMO_PID" 2>/dev/null
  kill "$RESUMO_PID" 2>/dev/null
  RESUMO_PID=""
}

iniciar_resumos() {
  ( while :; do sleep 60; gerar_resumo; done ) &
  RESUMO_PID=$!
  # ao sair: para o loop e grava um último resumo (o estado final, do motor)
  trap 'parar_resumos; node "$ENGINE" resumo "$FEATURE" --gravar >/dev/null 2>&1 || true' EXIT
}

# ── sequencial T-023 (ordem do tasks.md) ──
executar_seq_T_023() {
  info 'sequencial T-023 — Redirecionar mesa para acompanhamento após finalizar pedido'
  if rodar_tarefa seq 'T-023' 'Você executa UMA tarefa da feature "checkout-loja-publica" (fluxo onp-spec, spec-anchored).
Leia primeiro: .spec/features/checkout-loja-publica/spec.md, .spec/features/checkout-loja-publica/tasks.md e .spec/constituicao.md.

Sua tarefa (somente ela):
T-023 — "Redirecionar mesa para acompanhamento após finalizar pedido"
  critérios/refs: AC-069 (Redirecionamento após confirmar pedido na mesa)
  arquivos permitidos (e seus testes): frontend/app/loja/[slug]/page.tsx
  mensagem de commit: "T-023 checkout-loja-publica: Redirecionar mesa para acompanhamento após finalizar pedido"

Regras inegociáveis:
- Todo critério de aceite referenciado vira teste com @spec:AC-xxx no título.
- NUNCA enfraqueça, pule (skip/todo) ou apague um teste para passar — teste pulado não é prova e o audit acusa.
- Rode os testes localmente com `node scripts/run-all-tests.mjs` até passarem.
- NÃO edite tasks.md, NÃO rode onp-spec verify/audit e NÃO toque em outras tarefas — o orquestrador cuida disso.
- Ao final de CADA tarefa: `git add` só no que você tocou e um commit próprio.' 'claude-sonnet-5' low >> "$LOG_DIR/seq.log" 2>&1; then
    # commit de segurança se o agente esqueceu (rastreabilidade > perfeição)
    if [ -n "$(git status --porcelain)" ]; then
      git add -A && git commit -q -m 'T-023 checkout-loja-publica: Redirecionar mesa para acompanhamento após finalizar pedido (auto-commit do plano)'
    fi
    marcar_concluidas T-023
    verde "✔ T-023 concluída"
    return 0
  fi
  vermelho "✘ T-023 falhou (log: $LOG_DIR/seq.log)"
  amarelo "  reexecute só ela: bash .spec/features/checkout-loja-publica/executar-tarefas.sh --seq T-023"
  FALHAS="$FALHAS T-023"
  return 1
}

# ── sequencial T-024 (ordem do tasks.md) ──
executar_seq_T_024() {
  info 'sequencial T-024 — Backend: expor `gatewayConfigurado` nos endpoints públicos de estabelecimento'
  if rodar_tarefa seq 'T-024' 'Você executa UMA tarefa da feature "checkout-loja-publica" (fluxo onp-spec, spec-anchored).
Leia primeiro: .spec/features/checkout-loja-publica/spec.md, .spec/features/checkout-loja-publica/tasks.md e .spec/constituicao.md.

Sua tarefa (somente ela):
T-024 — "Backend: expor `gatewayConfigurado` nos endpoints públicos de estabelecimento"
  critérios/refs: AC-077 (Pagamento online aparece só quando o estabelecimento tem gateway configurado), AC-081 (Sem gateway configurado, só aparece "pagar na entrega"), AC-084 (Sem gateway configurado, mesa também só mostra pagamento manual)
  arquivos permitidos (e seus testes): backend/src/routes/cardapio.routes.ts
  mensagem de commit: "T-024 checkout-loja-publica: Backend: expor `gatewayConfigurado` nos endpoints públicos de estabelecimento"

Regras inegociáveis:
- Todo critério de aceite referenciado vira teste com @spec:AC-xxx no título.
- NUNCA enfraqueça, pule (skip/todo) ou apague um teste para passar — teste pulado não é prova e o audit acusa.
- Rode os testes localmente com `node scripts/run-all-tests.mjs` até passarem.
- NÃO edite tasks.md, NÃO rode onp-spec verify/audit e NÃO toque em outras tarefas — o orquestrador cuida disso.
- Ao final de CADA tarefa: `git add` só no que você tocou e um commit próprio.' 'claude-sonnet-5' low >> "$LOG_DIR/seq.log" 2>&1; then
    # commit de segurança se o agente esqueceu (rastreabilidade > perfeição)
    if [ -n "$(git status --porcelain)" ]; then
      git add -A && git commit -q -m 'T-024 checkout-loja-publica: Backend: expor `gatewayConfigurado` nos endpoints públicos de estabelecimento (auto-commit do plano)'
    fi
    marcar_concluidas T-024
    verde "✔ T-024 concluída"
    return 0
  fi
  vermelho "✘ T-024 falhou (log: $LOG_DIR/seq.log)"
  amarelo "  reexecute só ela: bash .spec/features/checkout-loja-publica/executar-tarefas.sh --seq T-024"
  FALHAS="$FALHAS T-024"
  return 1
}

# ── sequencial T-025 (ordem do tasks.md) ──
executar_seq_T_025() {
  info 'sequencial T-025 — Cupom de desconto no checkout de delivery'
  if rodar_tarefa seq 'T-025' 'Você executa UMA tarefa da feature "checkout-loja-publica" (fluxo onp-spec, spec-anchored).
Leia primeiro: .spec/features/checkout-loja-publica/spec.md, .spec/features/checkout-loja-publica/tasks.md e .spec/constituicao.md.

Sua tarefa (somente ela):
T-025 — "Cupom de desconto no checkout de delivery"
  critérios/refs: AC-070 (Campo de cupom disponível no checkout de delivery), AC-071 (Cupom inválido mostra mensagem de erro clara)
  arquivos permitidos (e seus testes): frontend/app/pedido/delivery/page.tsx
  mensagem de commit: "T-025 checkout-loja-publica: Cupom de desconto no checkout de delivery"

Regras inegociáveis:
- Todo critério de aceite referenciado vira teste com @spec:AC-xxx no título.
- NUNCA enfraqueça, pule (skip/todo) ou apague um teste para passar — teste pulado não é prova e o audit acusa.
- Rode os testes localmente com `node scripts/run-all-tests.mjs` até passarem.
- NÃO edite tasks.md, NÃO rode onp-spec verify/audit e NÃO toque em outras tarefas — o orquestrador cuida disso.
- Ao final de CADA tarefa: `git add` só no que você tocou e um commit próprio.' 'claude-sonnet-5' medium >> "$LOG_DIR/seq.log" 2>&1; then
    # commit de segurança se o agente esqueceu (rastreabilidade > perfeição)
    if [ -n "$(git status --porcelain)" ]; then
      git add -A && git commit -q -m 'T-025 checkout-loja-publica: Cupom de desconto no checkout de delivery (auto-commit do plano)'
    fi
    marcar_concluidas T-025
    verde "✔ T-025 concluída"
    return 0
  fi
  vermelho "✘ T-025 falhou (log: $LOG_DIR/seq.log)"
  amarelo "  reexecute só ela: bash .spec/features/checkout-loja-publica/executar-tarefas.sh --seq T-025"
  FALHAS="$FALHAS T-025"
  return 1
}

# ── sequencial T-026 (ordem do tasks.md) ──
executar_seq_T_026() {
  info 'sequencial T-026 — Login/criar conta obrigatórios no checkout de delivery'
  if rodar_tarefa seq 'T-026' 'Você executa UMA tarefa da feature "checkout-loja-publica" (fluxo onp-spec, spec-anchored).
Leia primeiro: .spec/features/checkout-loja-publica/spec.md, .spec/features/checkout-loja-publica/tasks.md e .spec/constituicao.md.

Sua tarefa (somente ela):
T-026 — "Login/criar conta obrigatórios no checkout de delivery"
  critérios/refs: AC-072 (Etapa de identificação exige conta autenticada), AC-073 (Criar conta durante o checkout), AC-074 (Entrar com conta já existente)
  arquivos permitidos (e seus testes): frontend/app/pedido/delivery/page.tsx
  mensagem de commit: "T-026 checkout-loja-publica: Login/criar conta obrigatórios no checkout de delivery"

Regras inegociáveis:
- Todo critério de aceite referenciado vira teste com @spec:AC-xxx no título.
- NUNCA enfraqueça, pule (skip/todo) ou apague um teste para passar — teste pulado não é prova e o audit acusa.
- Rode os testes localmente com `node scripts/run-all-tests.mjs` até passarem.
- NÃO edite tasks.md, NÃO rode onp-spec verify/audit e NÃO toque em outras tarefas — o orquestrador cuida disso.
- Ao final de CADA tarefa: `git add` só no que você tocou e um commit próprio.' 'claude-sonnet-5' high >> "$LOG_DIR/seq.log" 2>&1; then
    # commit de segurança se o agente esqueceu (rastreabilidade > perfeição)
    if [ -n "$(git status --porcelain)" ]; then
      git add -A && git commit -q -m 'T-026 checkout-loja-publica: Login/criar conta obrigatórios no checkout de delivery (auto-commit do plano)'
    fi
    marcar_concluidas T-026
    verde "✔ T-026 concluída"
    return 0
  fi
  vermelho "✘ T-026 falhou (log: $LOG_DIR/seq.log)"
  amarelo "  reexecute só ela: bash .spec/features/checkout-loja-publica/executar-tarefas.sh --seq T-026"
  FALHAS="$FALHAS T-026"
  return 1
}

# ── sequencial T-027 (ordem do tasks.md) ──
executar_seq_T_027() {
  info 'sequencial T-027 — Login opcional no check-in da mesa'
  if rodar_tarefa seq 'T-027' 'Você executa UMA tarefa da feature "checkout-loja-publica" (fluxo onp-spec, spec-anchored).
Leia primeiro: .spec/features/checkout-loja-publica/spec.md, .spec/features/checkout-loja-publica/tasks.md e .spec/constituicao.md.

Sua tarefa (somente ela):
T-027 — "Login opcional no check-in da mesa"
  critérios/refs: AC-075 (Opção "Já tenho conta" no check-in da mesa), AC-076 (Login preenche a comanda automaticamente)
  arquivos permitidos (e seus testes): frontend/app/loja/[slug]/page.tsx
  mensagem de commit: "T-027 checkout-loja-publica: Login opcional no check-in da mesa"

Regras inegociáveis:
- Todo critério de aceite referenciado vira teste com @spec:AC-xxx no título.
- NUNCA enfraqueça, pule (skip/todo) ou apague um teste para passar — teste pulado não é prova e o audit acusa.
- Rode os testes localmente com `node scripts/run-all-tests.mjs` até passarem.
- NÃO edite tasks.md, NÃO rode onp-spec verify/audit e NÃO toque em outras tarefas — o orquestrador cuida disso.
- Ao final de CADA tarefa: `git add` só no que você tocou e um commit próprio.' 'claude-sonnet-5' medium >> "$LOG_DIR/seq.log" 2>&1; then
    # commit de segurança se o agente esqueceu (rastreabilidade > perfeição)
    if [ -n "$(git status --porcelain)" ]; then
      git add -A && git commit -q -m 'T-027 checkout-loja-publica: Login opcional no check-in da mesa (auto-commit do plano)'
    fi
    marcar_concluidas T-027
    verde "✔ T-027 concluída"
    return 0
  fi
  vermelho "✘ T-027 falhou (log: $LOG_DIR/seq.log)"
  amarelo "  reexecute só ela: bash .spec/features/checkout-loja-publica/executar-tarefas.sh --seq T-027"
  FALHAS="$FALHAS T-027"
  return 1
}

# ── sequencial T-028 (ordem do tasks.md) ──
executar_seq_T_028() {
  info 'sequencial T-028 — Pagamento online real no checkout de delivery'
  if rodar_tarefa seq 'T-028' 'Você executa UMA tarefa da feature "checkout-loja-publica" (fluxo onp-spec, spec-anchored).
Leia primeiro: .spec/features/checkout-loja-publica/spec.md, .spec/features/checkout-loja-publica/tasks.md e .spec/constituicao.md.

Sua tarefa (somente ela):
T-028 — "Pagamento online real no checkout de delivery"
  critérios/refs: AC-077 (Pagamento online aparece só quando o estabelecimento tem gateway configurado), AC-078 (Checkout aciona o gateway real do estabelecimento), AC-079 ("Pagar na entrega" continua disponível com gateway configurado), AC-080 (Pagamento que falha ou é cancelado não perde o pedido), AC-081 (Sem gateway configurado, só aparece "pagar na entrega")
  arquivos permitidos (e seus testes): frontend/app/pedido/delivery/page.tsx, frontend/app/pedido/pagamento/page.tsx
  mensagem de commit: "T-028 checkout-loja-publica: Pagamento online real no checkout de delivery"

Regras inegociáveis:
- Todo critério de aceite referenciado vira teste com @spec:AC-xxx no título.
- NUNCA enfraqueça, pule (skip/todo) ou apague um teste para passar — teste pulado não é prova e o audit acusa.
- Rode os testes localmente com `node scripts/run-all-tests.mjs` até passarem.
- NÃO edite tasks.md, NÃO rode onp-spec verify/audit e NÃO toque em outras tarefas — o orquestrador cuida disso.
- Ao final de CADA tarefa: `git add` só no que você tocou e um commit próprio.' 'claude-opus-5' xhigh >> "$LOG_DIR/seq.log" 2>&1; then
    # commit de segurança se o agente esqueceu (rastreabilidade > perfeição)
    if [ -n "$(git status --porcelain)" ]; then
      git add -A && git commit -q -m 'T-028 checkout-loja-publica: Pagamento online real no checkout de delivery (auto-commit do plano)'
    fi
    marcar_concluidas T-028
    verde "✔ T-028 concluída"
    return 0
  fi
  vermelho "✘ T-028 falhou (log: $LOG_DIR/seq.log)"
  amarelo "  reexecute só ela: bash .spec/features/checkout-loja-publica/executar-tarefas.sh --seq T-028"
  FALHAS="$FALHAS T-028"
  return 1
}

# ── sequencial T-029 (ordem do tasks.md) ──
executar_seq_T_029() {
  info 'sequencial T-029 — Pagamento online real na mesa (por pedido ou comanda inteira)'
  if rodar_tarefa seq 'T-029' 'Você executa UMA tarefa da feature "checkout-loja-publica" (fluxo onp-spec, spec-anchored).
Leia primeiro: .spec/features/checkout-loja-publica/spec.md, .spec/features/checkout-loja-publica/tasks.md e .spec/constituicao.md.

Sua tarefa (somente ela):
T-029 — "Pagamento online real na mesa (por pedido ou comanda inteira)"
  critérios/refs: AC-082 (Pagar um pedido específico logo após finalizá-lo), AC-083 (Pagar a comanda inteira no final), AC-084 (Sem gateway configurado, mesa também só mostra pagamento manual)
  arquivos permitidos (e seus testes): frontend/app/pedido/acompanhar/page.tsx, frontend/app/pedido/pagamento/page.tsx
  mensagem de commit: "T-029 checkout-loja-publica: Pagamento online real na mesa (por pedido ou comanda inteira)"

Regras inegociáveis:
- Todo critério de aceite referenciado vira teste com @spec:AC-xxx no título.
- NUNCA enfraqueça, pule (skip/todo) ou apague um teste para passar — teste pulado não é prova e o audit acusa.
- Rode os testes localmente com `node scripts/run-all-tests.mjs` até passarem.
- NÃO edite tasks.md, NÃO rode onp-spec verify/audit e NÃO toque em outras tarefas — o orquestrador cuida disso.
- Ao final de CADA tarefa: `git add` só no que você tocou e um commit próprio.' 'claude-opus-5' high >> "$LOG_DIR/seq.log" 2>&1; then
    # commit de segurança se o agente esqueceu (rastreabilidade > perfeição)
    if [ -n "$(git status --porcelain)" ]; then
      git add -A && git commit -q -m 'T-029 checkout-loja-publica: Pagamento online real na mesa (por pedido ou comanda inteira) (auto-commit do plano)'
    fi
    marcar_concluidas T-029
    verde "✔ T-029 concluída"
    return 0
  fi
  vermelho "✘ T-029 falhou (log: $LOG_DIR/seq.log)"
  amarelo "  reexecute só ela: bash .spec/features/checkout-loja-publica/executar-tarefas.sh --seq T-029"
  FALHAS="$FALHAS T-029"
  return 1
}

# ── gate: quem decide é a máquina ────────────────────────────────────
rodar_gate() {
  echo
  info "gate: verify + audit --ci"
  evento --tipo gate --etapa inicio
  node "$ENGINE" verify "$FEATURE"
  local v=$?
  evento --tipo gate --etapa verify --exit "$v"
  node "$ENGINE" audit --ci
  AUDIT=$?
  evento --tipo gate --etapa audit --exit "$AUDIT"
  # fecha a contabilidade: status das tarefas + prova do verify no git
  if [ -n "$(git status --porcelain -- '.spec')" ]; then
    git add -A -- '.spec'
    git commit -q -m "$FEATURE: status das tarefas + prova do verify (plano)"
    info "status das tarefas e prova do verify commitados"
  fi
  return "$AUDIT"
}

encerrar() { # $1=escopo
  echo
  if [ -n "$FALHAS" ]; then vermelho "faixas/tarefas com falha:$FALHAS"; fi
  # sem gate não existe veredito: NUNCA anunciar alinhamento sem o audit
  if [ "$COM_GATE" -eq 0 ]; then
    evento --tipo fim --exit 1 --escopo "$1"
    if [ -z "$FALHAS" ]; then
      amarelo "○ trabalho de '$1' terminou SEM o gate (--sem-gate) — isto NÃO é prova de nada"
      amarelo "  para o veredito: bash .spec/features/checkout-loja-publica/executar-tarefas.sh --gate"
      exit 0
    fi
    vermelho "e ainda há falhas — conserte e rode o gate"
    exit 1
  fi
  rodar_gate
  local audit=$?
  if [ "$audit" -eq 0 ] && [ -z "$FALHAS" ]; then
    evento --tipo fim --exit 0 --escopo "$1"
    verde "✔ plano concluído — especificação e código alinhados (audit exit 0) na branch $BASE_BRANCH"
    info "próximo passo: revise e leve para a main quando quiser (git merge $BASE_BRANCH)"
    exit 0
  fi
  evento --tipo fim --exit 1 --escopo "$1"
  vermelho "plano terminou com pendências — leia a saída do audit acima e os logs em $LOG_DIR"
  amarelo "dica: reexecute só o que falhou (--faixa <id> / --seq <T-xxx>)"
  exit 1
}

executar_tudo() {
  evento --tipo inicio --escopo tudo
  iniciar_resumos
  info "logs em: $LOG_DIR"
  info "resumo geral de andamento: a cada 1 min aqui no terminal (e via: onp-spec resumo)"
  executar_seq_T_023 || true
  executar_seq_T_024 || true
  executar_seq_T_025 || true
  executar_seq_T_026 || true
  executar_seq_T_027 || true
  executar_seq_T_028 || true
  executar_seq_T_029 || true
  encerrar tudo
}

listar() {
  echo "execução: $RUN_ID (feature $FEATURE, branch $BASE_BRANCH)"
  echo "  seq       T-023 (sequencial)"
  echo "  seq       T-024 (sequencial)"
  echo "  seq       T-025 (sequencial)"
  echo "  seq       T-026 (sequencial)"
  echo "  seq       T-027 (sequencial)"
  echo "  seq       T-028 (sequencial)"
  echo "  seq       T-029 (sequencial)"
  echo
  echo "reexecutar uma faixa:    --faixa <id>"
  echo "reexecutar sequencial:   --seq <T-xxx>"
  echo "só o gate:               --gate"
}

MODO="tudo"
ALVO=""
while [ $# -gt 0 ]; do
  case "$1" in
    --listar) MODO="listar" ;;
    --gate) MODO="gate" ;;
    --sem-gate) COM_GATE=0 ;;
    --faixa) MODO="faixa"; ALVO="${2:-}"; shift ;;
    --seq) MODO="seq"; ALVO="${2:-}"; shift ;;
    -h|--help) sed -n "2,14p" "$0"; exit 0 ;;
    *) vermelho "argumento desconhecido: $1"; sed -n "2,14p" "$0"; exit 2 ;;
  esac
  shift
done

if [ "$MODO" = "listar" ]; then listar; exit 0; fi

preparar_ambiente

case "$MODO" in
  tudo) executar_tudo ;;
  gate) COM_GATE=1; iniciar_resumos; encerrar gate ;;
  faixa)
    case "$ALVO" in
      *) falhar "faixa desconhecida: '$ALVO' — veja as disponíveis com --listar" ;;
    esac ;;
  seq)
    case "$ALVO" in
      T-023) evento --tipo inicio --escopo "seq:T-023"; iniciar_resumos; executar_seq_T_023 || true; encerrar "seq:T-023" ;;
      T-024) evento --tipo inicio --escopo "seq:T-024"; iniciar_resumos; executar_seq_T_024 || true; encerrar "seq:T-024" ;;
      T-025) evento --tipo inicio --escopo "seq:T-025"; iniciar_resumos; executar_seq_T_025 || true; encerrar "seq:T-025" ;;
      T-026) evento --tipo inicio --escopo "seq:T-026"; iniciar_resumos; executar_seq_T_026 || true; encerrar "seq:T-026" ;;
      T-027) evento --tipo inicio --escopo "seq:T-027"; iniciar_resumos; executar_seq_T_027 || true; encerrar "seq:T-027" ;;
      T-028) evento --tipo inicio --escopo "seq:T-028"; iniciar_resumos; executar_seq_T_028 || true; encerrar "seq:T-028" ;;
      T-029) evento --tipo inicio --escopo "seq:T-029"; iniciar_resumos; executar_seq_T_029 || true; encerrar "seq:T-029" ;;
      *) falhar "tarefa sequencial desconhecida: '$ALVO' — veja as disponíveis com --listar" ;;
    esac ;;
esac
