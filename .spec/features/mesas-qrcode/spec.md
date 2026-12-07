# Spec: Mesas e QR Code

> feature: mesas-qrcode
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

Módulo "Mesas e QR Code" do painel admin (`admin/mesas/page.tsx`). Usuário
reportou "não estou conseguindo cadastrar mesas" — investigação encontrou o
código completo (frontend, backend, schema, validação Zod) e **não achou
nenhum problema estrutural**: o fluxo de criar mesa funciona ponta a ponta
quando o payload é válido. A causa real, confirmada lendo o código, é a
mesma categoria de bug encontrada em [[cardapio-admin]]: o frontend
descarta a mensagem de erro real do backend.

Achados confirmados (`admin/mesas/page.tsx:101-103`):
```js
} else {
    toast.error('Erro ao criar mesa');
}
```
Esse `else` nunca lê `response.json()` — não importa se o backend recusou
por número de mesa duplicado (`@@unique([estabelecimentoId, numero])`,
`schema.prisma:199`, checado explicitamente em `mesa.service.ts:91-100` com
a mensagem clara "Já existe uma mesa com este número"), por falta de
permissão (só `tipo: 'admin'` pode criar mesa, `role.middleware.ts:58`) ou
por validação Zod — a tela sempre mostra o mesmo texto genérico. O
placeholder do campo número ("Ex: 1, 2, 3...") também induz a repetir
números já usados em testes anteriores, o que é a causa mais provável do
relato específico do usuário.

## Histórias

### US-031 — Saber por que o cadastro de mesa falhou

Como gestor cadastrando uma mesa, quero ver a mensagem real quando o
cadastro falha, para saber se é um número repetido, falta de permissão, ou
outra coisa — em vez de só ver "Erro ao criar mesa".

#### AC-055 — Erro de criação/edição/exclusão de mesa mostra a causa real

- **Dado** uma tentativa de criar, editar ou excluir mesa que o backend
  rejeita (ex. número já cadastrado, campo inválido)
- **Quando** a resposta da API não é `ok`
- **Então** o toast de erro mostra a mensagem específica devolvida pelo
  backend, não o texto genérico fixo — cobre `criarMesa`, `carregarMesas`,
  `downloadQRCode` e `deletarMesa` (`admin/mesas/page.tsx`), que hoje
  compartilham o mesmo padrão de erro cego

## Fora de escopo

- Mudar as regras de negócio de mesa (unicidade de número, permissão só
  para `admin`) — comportamento mantido como está, só a mensagem de erro
  muda.
- Geração/download de QR Code — já funciona, não investigado como parte
  deste relato.

## Suposições

<!-- O que estamos ASSUMINDO sem confirmação. Status: aberta | confirmada | invalidada -->

| ID | Suposição | Status | Resolução |
|---|---|---|---|
| ASM-030 | O bug relatado ("não consigo cadastrar mesas") é o mesmo padrão de erro genérico encontrado em [[cardapio-admin]] (US-030) — não uma falha estrutural nova. Corrigir a exibição do erro real deve ser suficiente; se o usuário voltar a travar mesmo vendo a mensagem específica, é sinal de um problema diferente ainda não identificado | aberta | — |

## Perguntas em aberto

Nenhuma.
