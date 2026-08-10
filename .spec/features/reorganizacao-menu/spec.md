# Spec: Reorganização do menu lateral (nova IA)

> feature: reorganizacao-menu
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

Reorganização do menu lateral do Painel de Gestão, a partir de uma nova
Arquitetura de Informação (IA) definida pelo usuário com apoio de ChatGPT e
um protótipo no Figma Make. Troca as 7 seções atuais (Cardápio,
Estabelecimento, Operação, Recepção, Marketing, Sistema) por 5 fluxos
operacionais: Dashboard, Vendas, Produção, Relacionamento, Gestão. Ver
[design.md](design.md) para o mapa completo item-a-item e os arquivos
tocados.

## Histórias

### US-012 — Menu lateral organizado por fluxo operacional

Como usuário do Painel de Gestão, quero que o menu lateral siga o fluxo
natural da operação (vender → produzir → relacionar → gerir), para achar
cada tela mais rápido, sem precisar decorar onde cada cadastro foi
parar.

#### AC-026 — Sidebar mostra as 5 seções com os itens nos lugares certos

- **Dado** o Painel de Gestão carregado
- **Quando** o usuário olha o menu lateral
- **Então** aparecem exatamente 5 seções, nesta ordem e composição:
  - **Vendas**: Pedidos, Cardápio Online, Mesas e QR Code, Reservas, Fila
    de Espera, Garçom
  - **Produção**: Cozinha, Bar, Sobremesas, Expedição
  - **Relacionamento**: Clientes, Cupons, Campanhas, Avaliações
  - **Gestão**: Relatórios, Estabelecimentos, Usuários, Caixa, Pagamentos,
    Configurações
  (Dashboard fica fora de seção, como item único no topo, igual já é hoje)

### US-013 — Cardápio Online é onde já era Produtos

Como usuário, quero que o cadastro de produtos apareça como "Cardápio
Online" dentro de Vendas, para o nome do menu bater com o que a tela
realmente representa (a loja pública).

#### AC-027 — Produtos vira Cardápio Online, dentro de Vendas

- **Dado** o menu lateral
- **Quando** o usuário procura o cadastro de produtos
- **Então** encontra em Vendas → "Cardápio Online", apontando pra mesma
  tela que hoje é `/admin/produtos` — não existe mais uma seção "Cardápio"
  separada

### US-014 — Estação de Sobremesas na Produção

Como usuário cuja cozinha tem uma equipe de sobremesas separada, quero uma
terceira estação fixa (além de Cozinha e Bar), para os itens de sobremesa
pararem de se misturar com o painel da cozinha.

#### AC-028 — Categoria pode ser destinada à estação Sobremesas

- **Dado** o cadastro/edição de uma categoria de produto
- **Quando** o usuário escolhe o destino da categoria
- **Então** "Sobremesas" aparece como terceira opção, ao lado de Cozinha e
  Bar (continuam só essas 3 — nada de estações configuráveis livremente)

#### AC-029 — Painel de produção de Sobremesas mostra só os itens da estação

- **Dado** um pedido com item de uma categoria destinada a "Sobremesas"
- **Quando** o pedido é confirmado
- **Então** esse item aparece no painel de Sobremesas, não no de Cozinha
  nem no de Bar — mesmo comportamento de roteamento automático que já
  existe hoje entre Cozinha e Bar

### US-015 — Estabelecimentos concentra Área de Entrega e Canais de Venda

Como usuário, quero configurar área de entrega e canais de venda dentro da
mesma tela de Estabelecimentos, para não precisar navegar por itens de
menu separados para configurações do mesmo estabelecimento.

#### AC-030 — Área de Entrega vira aba dentro de Estabelecimentos

- **Dado** o menu lateral
- **Quando** o usuário procura "Área de Entrega"
- **Então** não existe mais como item de menu próprio — a configuração
  aparece como aba/seção dentro da tela de Estabelecimentos

#### AC-031 — Canais de Venda vira aba dentro de Estabelecimentos

- **Dado** o menu lateral
- **Quando** o usuário procura "Canais de Venda"
- **Então** não existe mais como item de menu próprio — a configuração
  aparece como aba/seção dentro da tela de Estabelecimentos

### US-016 — Campanhas concentra Automações e Banners

Como usuário, quero configurar automações e banners promocionais dentro de
uma única tela de Campanhas, para tratar tudo que é "ação de marketing" num
lugar só.

#### AC-032 — Automações vira aba/seção dentro de Campanhas

- **Dado** o menu lateral
- **Quando** o usuário procura "Automações"
- **Então** não existe mais como item de menu próprio — aparece como
  aba/seção dentro da tela de Campanhas (Relacionamento)

#### AC-033 — Banners vira aba/seção dentro de Campanhas

- **Dado** o menu lateral
- **Quando** o usuário procura "Banners"
- **Então** não existe mais como item de menu próprio — aparece como
  aba/seção dentro da tela de Campanhas (Relacionamento)

## Fora de escopo

- Sistema de "Capacidades habilitadas" (ligar/desligar módulos por
  estabelecimento) — é uma ideia maior dos PDFs, não entra nesta spec.
- Estações de Produção configuráveis livremente pelo admin (Forno, Café,
  Churrasqueira etc.) — decidido manter fixo em 3: Cozinha, Bar, Sobremesas.
- Mexer no app do Garçom em si (fluxo de atendimento/entrega) — só a
  posição dele no menu (Vendas) muda, não seu funcionamento.
- Unificar Cozinha/Bar/Sobremesas num painel de produção genérico único —
  continuam telas/rotas separadas, só a categoria de destino ganha uma
  terceira opção.

## Suposições

| ID | Suposição | Status | Resolução |
|---|---|---|---|
| ASM-013 | Garçom fica na seção Vendas, não em Produção — não é uma estação de preparo, é atendimento/entrega (modelo é o cliente pedir sozinho; garçom recebe e entrega) | confirmada | decidido com o usuário |
| ASM-014 | Produção mantém 3 estações fixas (Cozinha, Bar, Sobremesas) — não um sistema de estações configuráveis pelo admin | confirmada | decidido com o usuário, apesar da ideia original dos PDFs ser mais aberta |
| ASM-015 | "Área de Entrega" e "Canais de Venda" viram abas dentro de Estabelecimentos, não itens dentro de "Configurações" (diferente do que o Figma Make havia sugerido sozinho) | confirmada | decidido com o usuário |
| ASM-016 | "Caixa" e "Pagamentos" — de fato hoje "Pagamentos" já mora numa seção equivalente (antiga "Sistema"); a mudança real é a seção virar "Gestão" e "Caixa" (hoje em "Operação") entrar nela também | confirmada | observado ao comparar com o menu atual |

## Perguntas em aberto

Nenhuma.
