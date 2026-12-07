# Design: reorganizacao-menu

## Mapa completo — de onde vem, pra onde vai

| Item | Hoje (seção) | Nova seção | Mudança real |
|---|---|---|---|
| Visão geral | (topo, sem seção) | Dashboard | nenhuma |
| Pedidos | Estabelecimento | Vendas | só bucket |
| Produtos | Cardápio | Vendas ("Cardápio Online") | rename + bucket |
| Mesas e QR Code | Estabelecimento | Vendas | só bucket |
| Fila de Espera | Recepção | Vendas | só bucket |
| Reservas | Recepção | Vendas | só bucket |
| Garçom | Operação | Vendas | só bucket |
| Cozinha | Operação | Produção | só bucket |
| Bar | Operação | Produção | só bucket |
| **Sobremesas** | *(não existe)* | Produção | **nova estação** |
| Expedição | Operação | Produção | só bucket |
| Clientes (CRM) | Marketing | Relacionamento | só bucket |
| Cupons | Marketing | Relacionamento | só bucket |
| Automações | Marketing | Relacionamento ("Campanhas") | vira aba dentro de Campanhas |
| Banners | Marketing | Relacionamento ("Campanhas") | vira aba dentro de Campanhas |
| Avaliações | Sistema | Relacionamento | só bucket |
| Relatórios | Sistema | Gestão | só bucket |
| Estabelecimentos | Sistema | Gestão | ganha abas (Área de Entrega, Canais de Venda) |
| Área de Entrega | Estabelecimento | Gestão ("Estabelecimentos") | vira aba dentro de Estabelecimentos |
| Canais de Venda | Marketing | Gestão ("Estabelecimentos") | vira aba dentro de Estabelecimentos |
| Usuários e Garçons | Estabelecimento | Gestão ("Usuários") | Garçom sai daqui (vai pra Vendas), sobra só Usuários |
| Caixa | Operação | Gestão | só bucket (rota `/caixa` não muda) |
| Pagamentos | Sistema | Gestão | só bucket |
| Configurações | Sistema | Gestão | só bucket |

## Componentes tocados

**Frontend**
- `frontend/components/PainelSidebar.tsx` — a função `getMenu()` é reescrita
  do zero com as 5 seções acima; todos os `href` continuam apontando pras
  mesmas rotas que já existem hoje (nenhuma rota muda de lugar, exceto a
  nova Sobremesas).
- `frontend/app/(painel)/sobremesas/page.tsx` — novo, espelhando
  `(painel)/cozinha/page.tsx` e `(painel)/bar/page.tsx` (mesmo componente,
  só troca o `destino` da query e os textos/ícone).
- `frontend/app/(painel)/admin/estabelecimentos/page.tsx` — ganha abas
  internas pra Área de Entrega e Canais de Venda (conteúdo hoje vive em
  `admin/areas-entrega/page.tsx` e `admin/canais/page.tsx` — decidir na
  fase de Tarefas se as abas reaproveitam esses componentes via import ou
  se o conteúdo é movido pra dentro do arquivo de Estabelecimentos).
- Nova tela `frontend/app/(painel)/admin/campanhas/page.tsx` — ganha abas
  pra Automações e Banners (hoje em `admin/automacoes/page.tsx` e
  `admin/banners/page.tsx`, mesma decisão de reaproveitamento acima).
- `admin/areas-entrega`, `admin/canais`, `admin/automacoes`, `admin/banners`
  — deixam de ser destinos de link do menu; se as abas absorverem o
  conteúdo diretamente, essas pastas podem ser removidas depois (fase de
  Tarefas decide).

**Backend**
- `backend/prisma/schema.prisma` — `enum DestinoCategoria` ganha
  `SOBREMESAS` (migration puramente aditiva, não destrutiva).
- **Nenhuma mudança de controller necessária** —
  `cozinha.controller.ts` já filtra por `destino` via query param
  genérico (`req.query.destino`); um terceiro valor funciona sem alterar
  lógica nenhuma.
- Formulário de categoria (onde hoje só existe Cozinha/Bar como destino)
  ganha a opção Sobremesas.

## Decisões de arquitetura

1. **Reorganização é majoritariamente cosmética.** A maior parte dos itens
   só muda de "bucket" no array do menu — nenhuma rota, controller ou
   schema é tocado. Isso mantém o risco baixo pra maior parte do escopo.
2. **Sobremesas reaproveita 100% do padrão Cozinha/Bar.** Mesmo componente
   de painel, mesmo endpoint, só muda o filtro — sem novo código de
   backend.
3. **Estabelecimentos e Campanhas viram "hubs" com abas.** Ainda não
   decidido (fica pra Tarefas) se as abas importam os componentes
   existentes como estão, ou se o conteúdo é fisicamente movido pra dentro
   do novo arquivo — a spec exige o resultado observável (aba aparece,
   link antigo some do menu), não a implementação exata.
