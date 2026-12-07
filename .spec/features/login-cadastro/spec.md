# Spec: Login, cadastro e onboarding da plataforma

> feature: login-cadastro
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

Feature grande, multi-componente, que cobre toda a "porta de entrada" da
plataforma: login (com retomada de cadastro incompleto, reset de senha e
sessão longa) e cadastro (com termos de privacidade). Reúne 4 sub-histórias
que antes estavam em specs separadas — juntas aqui porque compartilham as
mesmas telas (`auth/login`, `auth/callback`, `cadastro`, `boas-vindas`) e o
mesmo objetivo: destravar o fluxo de entrada de quem já testamos ontem e
achamos incompleto. Ver [design.md](design.md) para os componentes tocados e
as decisões de arquitetura por trás de cada história.

## Histórias

<!-- Sub-história 1: gate de onboarding incompleto -->

### US-001 — Retomar o cadastro do estabelecimento ao logar

Como usuário que criou a conta mas não terminou de configurar o
estabelecimento, quero ser levado de volta ao assistente de configuração ao
fazer login, para não perder o progresso nem achar que já terminei.

#### AC-001 — Login com estabelecimento incompleto retoma o assistente

- **Dado** um usuário cujo estabelecimento está com cadastro incompleto
  (falta ao menos um dos campos obrigatórios: nomeFantasia, cep, logradouro,
  numero, bairro, cidade, estado, telefone)
- **Quando** ele faz login com sucesso (login por senha ou callback OAuth)
- **Então** ele é redirecionado para `/boas-vindas`, não para
  `/admin/dashboard`

#### AC-002 — Login com estabelecimento completo vai direto ao dashboard

- **Dado** um usuário cujo estabelecimento tem todos os campos obrigatórios
  preenchidos
- **Quando** ele faz login com sucesso (login por senha ou callback OAuth)
- **Então** ele é redirecionado para `/admin/dashboard` normalmente

### US-002 — API informa de forma confiável se o cadastro está completo

Como sistema, preciso calcular no backend (não só no cliente) se o cadastro
do estabelecimento está completo, para que o redirecionamento no login não
dependa de uma checagem que hoje só roda depois do dashboard já ter
renderizado.

#### AC-003 — Resposta de login/me expõe o indicador de cadastro completo

- **Dado** um estabelecimento com campos obrigatórios pendentes
- **Quando** a API responde ao login ou a `/api/auth/me`
- **Então** o payload inclui um indicador explícito calculado no backend
  (`cadastroCompleto: boolean`), usando os mesmos campos hoje checados em
  `frontend/app/(painel)/layout.tsx`

#### AC-005 — Navegação direta para o painel também é bloqueada

- **Dado** um usuário já autenticado (sessão existente) cujo estabelecimento
  está com cadastro incompleto
- **Quando** ele navega diretamente para qualquer rota `/admin/*` (sem passar
  por login/callback nessa visita)
- **Então** `frontend/middleware.ts` o redireciona para `/boas-vindas` antes
  da página renderizar

#### AC-014 — Concluir o wizard reemite o token com o indicador atualizado

- **Dado** um usuário que acabou de terminar a última etapa do wizard de
  boas-vindas (`handleFinish`)
- **Quando** o backend confirma a atualização do estabelecimento
- **Então** a resposta inclui um novo JWT com `cadastroCompleto: true`, e o
  frontend substitui o token salvo (cookie e localStorage) por esse novo —
  sem isso, o middleware continuaria barrando o acesso ao dashboard com um
  token antigo já desatualizado

### US-003 — Banner de configuração pendente aponta para um link válido

Como usuário que dispensou o banner de "complete seu cadastro" no painel,
quero que o link do banner funcione, para conseguir retomar a configuração
sem precisar deslogar e logar de novo.

#### AC-004 — Banner leva ao assistente existente

- **Dado** o banner de cadastro incompleto exibido em `(painel)/layout.tsx`
- **Quando** o usuário clica no link do banner
- **Então** ele é levado para `/boas-vindas` (rota existente), não para
  `/boas-vindas/completar-perfil` (rota inexistente hoje)

#### AC-025 — Banner só aparece quando o cadastro está mesmo incompleto

- **Dado** um estabelecimento com os 8 campos obrigatórios preenchidos
  (nomeFantasia, cep, logradouro, numero, bairro, cidade, estado, telefone)
- **Quando** o usuário abre o painel
- **Então** o banner de "cadastro incompleto" NÃO aparece

> **Achado ao testar a tela**: hoje o banner aparece **sempre**, para
> qualquer estabelecimento, mesmo 100% completo. Causa raiz confirmada em
> `(painel)/layout.tsx:50`: `const est = data.estabelecimento` lê um campo
> que não existe na raiz da resposta — o estabelecimento vem aninhado em
> `data.workspaces[0].estabelecimento`. Como consequência, `est` é sempre
> `undefined`, e junto com o banner quebrado isso também deixa
> silenciosamente quebrados o nome do estabelecimento exibido no painel e a
> detecção de "delivery only" (`aceitaDelivery`/`aceitaConsumoLocal`), que
> usam a mesma variável. A correção desta tarefa é ler o caminho certo
> (`data.workspaces?.[0]?.estabelecimento`) — resolve os três problemas de
> uma vez. Depois que T-001 expuser `cadastroCompleto` pronto na resposta
> (AC-003), este trecho para de calcular "completo" sozinho e passa a só
> ler o campo do backend; nome exibido e delivery-only continuam
> precisando do `est` correto de qualquer forma.

<!-- Sub-história 2: reset de senha por e-mail -->

### US-004 — Receber e-mail de redefinição de senha

Como usuário que esqueceu a senha, quero receber um e-mail com um link para
redefinir minha senha, para conseguir recuperar o acesso à minha conta.

#### AC-006 — Solicitar redefinição envia e-mail real com link

- **Dado** um usuário administrador com e-mail cadastrado que solicita
  "esqueci minha senha"
- **Quando** o backend processa a solicitação
- **Então** um e-mail é enviado via Resend contendo um link para
  `{FRONTEND_URL}/auth/resetar-senha?token={resetToken}`, com o mesmo token
  JWT válido por 1h que já é gerado hoje

#### AC-007 — E-mail não cadastrado não revela nada e não quebra

- **Dado** uma solicitação de "esqueci minha senha" para um e-mail que não
  existe (ou que existe mas não é de um admin)
- **Quando** o backend processa a solicitação
- **Então** a resposta é a mesma mensagem genérica de sempre ("se o e-mail
  estiver cadastrado...") e nenhum e-mail é enviado — comportamento que já
  existe hoje e não deve mudar

#### AC-008 — Falha no envio de e-mail não expõe o token nem quebra a resposta

- **Dado** que o serviço de e-mail (Resend) está fora do ar ou retorna erro
- **Quando** o backend tenta enviar o e-mail de redefinição
- **Então** a resposta ao cliente continua sendo a mensagem genérica de
  sucesso (não revela a falha interna), o erro é registrado no log
  (`logger.error`), e o token nunca é devolvido na resposta HTTP em produção

<!-- Sub-história 3: manter conectado 30 dias -->

### US-005 — Permanecer conectado por mais tempo

Como usuário que marca "manter conectado por 30 dias" ao logar, quero
continuar autenticado por 30 dias sem precisar logar de novo, para não ter
que digitar e-mail/senha toda vez que abrir o painel.

#### AC-009 — Checkbox marcado emite token de 30 dias

- **Dado** um login por e-mail/senha com o checkbox "manter conectado"
  marcado
- **Quando** o login é concluído com sucesso
- **Então** o JWT emitido tem validade de 30 dias (`expiresIn: '30d'`),
  independente do valor de `JWT_EXPIRES_IN`

#### AC-010 — Checkbox desmarcado mantém o comportamento atual

- **Dado** um login por e-mail/senha com o checkbox "manter conectado" **não**
  marcado
- **Quando** o login é concluído com sucesso
- **Então** o JWT emitido segue usando `JWT_EXPIRES_IN` (hoje 7 dias) — sem
  mudança de comportamento

<!-- Sub-história 4: modal de termos de privacidade -->

### US-006 — Ler os termos antes de aceitar

Como usuário me cadastrando (ou preenchendo o wizard), quero conseguir abrir
e ler os termos de uso e a política de privacidade sem sair da tela onde
estou, para saber o que estou aceitando sem perder o que já preenchi.

> **Verificado ao testar a tela** (não é mais suposição): a etapa 5
> ("Termos") do wizard `/boas-vindas` já tem um texto completo embutido
> (`boas-vindas/page.tsx:972-985` — 4 seções, incluindo LGPD) e 3 checkboxes
> obrigatórios (`aceitaTermos`, `aceitaPrivacidade`, `autorizaLgpd`) que já
> bloqueiam o "Finalizar Cadastro" se não marcados. **Não falta texto —
> falta só 2 links.** Dentro dessa mesma etapa, os links "Termos de Uso" e
> "Política de Privacidade" (`page.tsx:989-990`) são `href="#"`, e a tela de
> `/cadastro` tem um terceiro link solto, também `href="#"`, sem nenhum
> texto de apoio por perto.

#### AC-011 — Link no cadastro abre modal com o texto já existente

- **Dado** a tela de cadastro (`/cadastro`)
- **Quando** o usuário clica no link "Termos e Privacidade"
- **Então** um modal abre por cima da tela exibindo o mesmo texto já escrito
  no wizard (extraído para um componente compartilhado, não reescrito) —
  sem navegar para nenhuma outra URL

#### AC-012 — Os 2 links dentro do wizard abrem o mesmo modal

- **Dado** a etapa "Termos" do wizard de boas-vindas, com o texto já
  exibido inline na caixa rolável
- **Quando** o usuário clica em "Termos de Uso" ou em "Política de
  Privacidade" (os 2 links hoje quebrados)
- **Então** o mesmo modal do AC-011 abre por cima da tela — não precisa
  duplicar o texto, só parar de apontar pra `#`

#### AC-013 — Fechar o modal preserva o formulário

- **Dado** o modal de termos aberto a partir do cadastro ou do wizard, com
  campos já preenchidos no formulário por trás
- **Quando** o usuário fecha o modal (botão de fechar ou clique fora)
- **Então** ele volta à tela anterior com todos os campos já preenchidos
  intactos — nenhum dado do formulário é perdido

## Fora de escopo

- Mudar os passos ou o conteúdo do assistente `/boas-vindas` em si (ex.:
  etapa de cadastro de produto) — avaliado e descartado com o usuário.
- Qualquer campo de progresso persistido no banco para "cadastro completo"
  (ver ASM-001) — o cálculo é sempre em tempo real a partir dos campos já
  existentes.
- Trocar o formato de link/token do reset de senha por código numérico —
  decidido manter o link.
- Template visual rico do e-mail de reset — texto simples nesta primeira
  versão.
- Rate limiting da rota `forgotPassword`.
- "Manter conectado" no login social (Google/Microsoft) — só no formulário
  de e-mail/senha por enquanto.
- Revogação de sessão / logout remoto / refresh token — a solução usa só o
  JWT único existente com prazo variável, não um mecanismo de sessão novo.
- Redigir o texto jurídico definitivo dos termos — reaproveita o texto que
  já existe no wizard (ASM-006); revisão jurídica do conteúdo fica pra
  depois.
- Persistir no backend os checkboxes de aceite (`aceitaTermos`,
  `aceitaPrivacidade`, `autorizaLgpd`, `receberNovidades`) — hoje eles já
  existem e já bloqueiam o "Finalizar Cadastro" no wizard (client-side),
  mas são enviados dentro do `formData` do `PUT /api/auth/me/estabelecimento`
  sem campo correspondente no schema — ficam descartados silenciosamente.
  Não é bug introduzido por esta feature, mas vale registrar como achado
  pra uma spec futura de conformidade/LGPD, se for prioridade.
- Versionamento de termos (histórico de versões aceitas por usuário).
- Página própria (`/termos`) em vez de modal — decidido usar modal.

## Suposições

| ID | Suposição | Status | Resolução |
|---|---|---|---|
| ASM-001 | "Cadastro completo" é calculado em tempo real no backend a partir dos campos nomeFantasia/cep/logradouro/numero/bairro/cidade/estado/telefone — sem novo campo no schema, sem migration | confirmada | decidido com o usuário: opção "calcular em tempo real", evita migration agora |
| ASM-002 | Usar Resend (`resend` npm) como serviço de envio de e-mail, com API key em variável de ambiente (`RESEND_API_KEY`) | confirmada | decidido com o usuário |
| ASM-003 | O remetente ("from") do e-mail usa o domínio de teste do Resend (`onboarding@resend.dev`) por enquanto, até o usuário configurar um domínio verificado próprio | confirmada | decidido com o usuário (ver Q-002) |
| ASM-004 | 30 dias fixos quando marcado (não configurável pelo usuário final) — mesma unidade de tempo já usada em `JWT_EXPIRES_IN` | confirmada | direto da descrição do usuário |
| ASM-005 | Não é necessário nenhum campo novo no schema para "manter conectado" — o prazo vive só no `expiresIn` do JWT assinado no momento do login | confirmada | segue o modelo atual (JWT stateless, sem tabela de sessão) |
| ASM-006 | Modal de termos reaproveita o texto que já existe hoje em `boas-vindas/page.tsx` (Step5) — nada de placeholder novo; o texto já cobre LGPD e é o que o usuário já via até criar o wizard | confirmada | corrigido depois de testar a tela — o texto genérico já existe, só estava preso dentro do wizard |
| ASM-007 | Um único componente de modal é reaproveitado nos dois pontos de entrada (cadastro e wizard), em vez de duas implementações separadas | confirmada | decisão técnica — evita duplicar o mesmo texto/estrutura em dois lugares |
| ASM-008 | O JWT passa a ser salvo também em cookie (além do localStorage), com o claim `cadastroCompleto` embutido no token — o middleware decodifica o token direto, sem chamada de rede extra a cada navegação | confirmada | decidido com o usuário — evita latência extra; o token é reemitido no fim do wizard (AC-014) pra nunca ficar desatualizado |
| ASM-009 | O middleware usa a lib `jose` (nova dependência no frontend) pra verificar a assinatura do JWT no Edge Runtime — `jsonwebtoken` (usado no backend) não roda em Edge | confirmada | decidido com o usuário — mantém a mesma garantia de segurança do backend, em vez de só decodificar sem verificar |

## Perguntas em aberto

| ID | Pergunta | Status | Resposta |
|---|---|---|---|
| Q-001 | O gate de redirecionamento deve rodar em middleware (server-side, antes de qualquer render) ou só nas páginas de login/callback? | respondida | Middleware — cobre login, callback OAuth e navegação direta pra `/admin/*` num lugar só (AC-005) |
| Q-002 | Qual e-mail de remetente ("from") usar — já existe um domínio verificado no Resend, ou seguimos com o domínio de teste (`onboarding@resend.dev`) até configurar um domínio próprio? | respondida | Domínio de teste do Resend por enquanto (ver ASM-003) |
