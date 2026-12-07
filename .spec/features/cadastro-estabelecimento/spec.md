# Spec: Onboarding do estabelecimento (wizard)

> feature: cadastro-estabelecimento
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

Redesenho do wizard `/boas-vindas` — o primeiro cadastro do estabelecimento
em si (distinto de `login-cadastro`, que cuida da conta/responsável). Nasceu
de testar a tela ao vivo: o wizard atual tem 5 etapas (Dados do Negócio,
Endereço e Contato, Responsável, Operação, Termos), layout de banner +
formulário empilhado, e uma incoerência de campos obrigatórios com a
checagem de "cadastro completo" usada por [[login-cadastro]] (`AC-003`) — o
formulário só exige 3 dos 8 campos que definem "completo". Ver
[design.md](design.md) para a referência visual usada (InsideBox).

## Histórias

### US-007 — Navegar o wizard com progresso visível

Como usuário preenchendo o cadastro do estabelecimento, quero ver claramente
em qual etapa estou e quais já terminei, para não me perder no processo.

#### AC-015 — Layout de duas colunas com sidebar de etapas

- **Dado** o wizard `/boas-vindas` em qualquer etapa
- **Quando** a tela carrega
- **Então** o layout vira duas colunas: sidebar esquerda com a lista de
  etapas (check verde nas concluídas, destaque na atual — referência visual
  em [design.md](design.md)) e coluna direita com o formulário da etapa +
  botões Anterior/Próximo; o banner "Bem-vindo, {nome}!" deixa de existir

### US-008 — Dados do Negócio reúne identificação e contato

Como usuário cadastrando o estabelecimento, quero informar nome, documento e
contato num só lugar, para não precisar procurar esses campos em etapas
diferentes.

#### AC-016 — Nome Fantasia e Razão Social lado a lado

- **Dado** a etapa "Dados do Negócio"
- **Quando** a tela renderiza
- **Então** Nome Fantasia (obrigatório) e Razão Social (opcional) aparecem
  em duas colunas lado a lado; CNPJ/CPF continua como está hoje

#### AC-017 — Telefone/WhatsApp (obrigatório) e redes sociais migram para esta etapa

- **Dado** a etapa "Dados do Negócio"
- **Quando** o usuário preenche o contato do estabelecimento
- **Então** o campo, renomeado de "Telefone Comercial" para
  "Telefone/WhatsApp" (obrigatório — alimenta o botão de WhatsApp flutuante
  da loja online), e uma seção de Redes Sociais (botão "Adicionar rede
  social", lista de redes comuns pra escolher, ícone da rede exibido após
  selecionada) aparecem aqui — e não existem mais na etapa de Endereço

### US-009 — Endereço com preenchimento automático por CEP

Como usuário cadastrando o estabelecimento, quero digitar só o CEP e ter o
resto do endereço preenchido automaticamente, para gastar menos tempo e
errar menos campo.

#### AC-018 — Busca automática ao completar o CEP

- **Dado** o campo CEP vazio na etapa "Endereço"
- **Quando** o usuário termina de digitar os 8 dígitos do CEP
- **Então** a busca (ViaCEP/BrasilAPI, integração que já existe hoje via
  clique manual na lupa) dispara sozinha, sem precisar clicar em nada

#### AC-019 — Campos derivados do CEP viram exibição compacta

- **Dado** uma busca de CEP bem-sucedida
- **Quando** o resultado volta (logradouro, bairro, cidade, estado)
- **Então** esses 4 campos aparecem em modo compacto/somente-leitura (não
  mais como inputs abertos); só Número e Complemento continuam editáveis

#### AC-020 — CEP é obrigatório

- **Dado** a etapa "Endereço" sem CEP preenchido
- **Quando** o usuário tenta avançar
- **Então** o formulário bloqueia o avanço — CEP passa a ser obrigatório
  (é a base do posicionamento no mapa e da área de entrega)

### US-010 — Não repetir o cadastro do responsável

Como usuário que já criou a conta antes de chegar no wizard, não quero
preencher meu nome/e-mail/senha de novo, para não duplicar um passo que já
terminei.

#### AC-021 — Etapa "Responsável da Conta" removida

- **Dado** o wizard de onboarding
- **Quando** o usuário navega pelas etapas
- **Então** existem 4 etapas (Dados do Negócio, Endereço, Operação, Termos)
  — a etapa "Responsável" não existe mais; gestão de usuários adicionais
  passa a acontecer depois, dentro do sistema, fora do wizard

### US-011 — Operação define o tipo de negócio e o horário completo

Como usuário configurando o estabelecimento, quero indicar que tipo de
negócio eu tenho e todos os horários relevantes (incluindo feriados), para o
sistema já nascer ajustado ao meu tipo de operação.

#### AC-022 — Seleção do tipo de estabelecimento

- **Dado** a etapa "Operação"
- **Quando** a tela renderiza
- **Então** aparece uma seleção de tipo de negócio em cards clicáveis
  (referência visual em [design.md](design.md)) — o tipo escolhido
  influencia quais funcionalidades o sistema habilita

#### AC-023 — Horário de funcionamento ganha categoria "Feriados"

- **Dado** a seção "Horário de Funcionamento"
- **Quando** a tela renderiza
- **Então** existem 3 categorias de horário: Segunda a Sexta, Sábado e
  Domingo, e Feriados (nova) — cada uma com horário de abertura/fechamento

#### AC-024 — Selects de horário parecem selects

- **Dado** os campos de horário (hoje `<select>` simples mostrando só
  "10:00")
- **Quando** o usuário olha pro campo
- **Então** fica visualmente claro que é um campo clicável/select (ícone e
  rótulo com espaçamento correto, sem sobrepor; indicador visual de
  dropdown) — achado ao testar a tela: hoje o ícone (`calendar_today`,
  `weekend`) e o rótulo ficam espremidos e o campo não parece interativo

## Fora de escopo

- Reescrever a etapa "Termos e Privacidade" — já testado e confirmado
  correto: o botão "Finalizar Cadastro" só habilita com os 3 checkboxes
  obrigatórios marcados (`aceitaTermos`, `aceitaPrivacidade`, `autorizaLgpd`).
  Ver também [[login-cadastro]] US-006 para o modal de leitura do texto.
  Nenhuma mudança nesta etapa.
- Persistência progressiva do wizard (salvar a cada etapa, não só no
  final) — fora de escopo aqui; ver `ASM-011`.
- Gestão de usuários adicionais (a etapa "Responsável" removida não vira
  nenhuma tela nova neste momento — fica para quando o usuário pedir).
- Alterar como o CNPJ/CPF é validado — mantido como está.

## Suposições

| ID | Suposição | Status | Resolução |
|---|---|---|---|
| ASM-010 | Telefone/WhatsApp (ex-"Telefone Comercial"), ao migrar pra "Dados do Negócio", vira obrigatório — alimenta o WhatsApp flutuante da loja online | confirmada | decidido com o usuário |
| ASM-011 | Com ASM-010 confirmada, o redesenho fecha 100% a incoerência original entre o wizard e `isFullyConfigured` (`login-cadastro` AC-003): CEP obrigatório + auto-preenchimento cobre logradouro/bairro/cidade/estado, nomeFantasia já era obrigatório, e telefone agora também — os 8 campos batem | confirmada | consequência da decisão em ASM-010 |
| ASM-012 | O bug visual dos selects de horário (AC-024) não foi reproduzido nos testes em desktop/mobile feitos durante a especificação — a correção é preventiva (espaçamento e affordance), não uma reprodução exata do que o usuário viu | confirmada | registrado para não perder o achado, mesmo sem reprodução |

## Perguntas em aberto

| ID | Pergunta | Status | Resposta |
|---|---|---|---|
| Q-003 | Telefone/WhatsApp deve ser obrigatório na etapa "Dados do Negócio"? | respondida | Sim, obrigatório — alimenta o WhatsApp flutuante da loja online (ver ASM-010) |
