# Spec: Fila de Espera

> feature: fila-espera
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

Módulo "Fila de Espera" do painel admin (`admin/recepcao/fila/page.tsx`).
Usuário relatou 3 pontos; investigação confirma os 3, com uma causa raiz
diferente da suposta para o primeiro:

1. **"Não está aparecendo o botão de registrar"** — o botão "Adicionar à
   Fila" existe e funciona (`page.tsx:185-191`), sem gate de permissão na
   própria página. A causa real é de **navegação**, não da tela em si: o
   link "Fila de Espera" no menu lateral só aparece quando o estabelecimento
   **não** é `isDeliveryOnly` (`PainelSidebar.tsx:32-53`, calculado em
   `(painel)/layout.tsx:65-69` como `aceitaDelivery && !aceitaConsumoLocal`).
   Se essa combinação de flags estiver mal configurada pro estabelecimento
   do usuário, o item some do menu e ele nunca chega na tela onde o botão
   existe.
2. **UI pouco amigável** — mesmo padrão de Reservas: telefone sem máscara
   (`page.tsx:166-172`), sem componente de data/hora customizado, e sem
   nenhuma estimativa de tempo de espera.
3. **Ações "Chamado"/"Sentou" não consideram mesas vagas** — confirmado:
   `atualizarStatusFila` (`recepcao.controller.ts:53-68`) só faz um
   `prisma.filaEspera.update`, sem checar mesa nenhuma. O conceito de
   "mesa livre" já existe e é calculável
   (`mesa.service.ts:36-64`, `status: mesa._count.comandas > 0 ? 'ocupada' : 'livre'`)
   mas não é consultado por esta tela.

## Histórias

### US-035 — Encontrar a Fila de Espera no menu mesmo com delivery ativo

Como gestor com delivery E consumo local ativos ao mesmo tempo, quero ver o
link "Fila de Espera" no menu, para não pensar que a função sumiu ou quebrou.

#### AC-061 — Link do menu segue os flags reais do estabelecimento

- **Dado** um estabelecimento com `aceitaConsumoLocal: true` (mesmo que
  `aceitaDelivery` também seja `true`)
- **Quando** o menu lateral renderiza
- **Então** os links "Reservas" e "Fila de Espera" aparecem — o cálculo de
  `isDeliveryOnly` (`(painel)/layout.tsx`) não deve esconder funções de
  consumo local de estabelecimentos híbridos; só esconde quando o
  estabelecimento é delivery-only de verdade (`aceitaDelivery && !aceitaConsumoLocal`,
  que já é a regra hoje — o critério de aceite serve para garantir que essa
  regra continue correta depois da correção do bug relatado, e não regrida)

### US-036 — Preencher a fila com uma UI agradável

Como recepcionista registrando um cliente na fila, quero telefone com
máscara e uma UI consistente com o resto do painel, mesmo problema já
identificado em [[reservas]] (US-033).

#### AC-062 — Campo de telefone aplica máscara ao digitar

- **Dado** o formulário de adicionar à fila
- **Quando** o usuário digita o telefone
- **Então** a máscara `(00) 00000-0000` é aplicada — reusa o mesmo util
  compartilhado de `maskTelefone` criado em [[reservas]] (ASM-031)

### US-037 — Só chamar/sentar quando houver mesa disponível

Como recepcionista, quero que "Chamar" e principalmente "Sentou" levem em
conta quantas mesas estão livres, para não sentar um cliente sem ter onde
colocá-lo.

#### AC-063 — Ação "Sentou" avisa quando não há mesa livre

- **Dado** um cliente na fila com status `chamado` e nenhuma mesa livre no
  momento (todas com `status: 'ocupada'`, calculado como já existe em
  `mesa.service.ts`)
- **Quando** o recepcionista tenta marcar "Sentou"
- **Então** a ação é bloqueada com um aviso claro ("Nenhuma mesa livre no
  momento") — em vez de permitir marcar sentado sem mesa disponível

#### AC-064 — Painel mostra quantas mesas estão livres

- **Dado** a tela de Fila de Espera
- **Quando** ela carrega
- **Então** um indicador mostra a contagem de mesas livres/total (mesma
  fonte de dado que alimenta AC-063), para o recepcionista decidir sem
  precisar checar a tela de Mesas em outra aba

## Fora de escopo

- Mudar o `model FilaEspera` ou os status possíveis (`aguardando | chamado
  | sentado | cancelado`) — enum mantido como está.
- Estimativa automática de tempo de espera (fila virtual, notificação por
  SMS) — fora de escopo, feature maior que não foi pedida aqui.
- Reservas — spec própria, ver [[reservas]].

## Suposições

<!-- O que estamos ASSUMINDO sem confirmação. Status: aberta | confirmada | invalidada -->

| ID | Suposição | Status | Resolução |
|---|---|---|---|
| ASM-032 | "Chamar" (diferente de "Sentou") continua sem bloqueio de mesa — só "Sentou" exige mesa livre, porque chamar o cliente para se preparar é uma ação válida mesmo se a mesa ainda não esvaziou (ela pode esvaziar nos próximos minutos) | aberta | — |

## Perguntas em aberto

Nenhuma.
