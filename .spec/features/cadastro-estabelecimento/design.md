# Design: cadastro-estabelecimento

## Referência visual (enviada pelo usuário — InsideBox)

Layout de duas colunas:
- **Coluna esquerda (fixa, menor)**: lista vertical de etapas. Cada etapa
  concluída mostra um círculo verde com check; a etapa atual mostra um
  número em destaque (cor de marca) com o rótulo em negrito na mesma cor;
  etapas futuras ficam em cinza claro, só com o número.
- **Coluna direita (formulário)**: título da etapa + subtítulo curto,
  campos do formulário, e os botões "Previous step" / "Next step" alinhados
  na parte inferior (esquerda e direita, respectivamente).
- Sem banner de boas-vindas ocupando espaço no topo — a coluna direita
  começa direto no título da etapa.
- Card de tipo de negócio (referência da tela "Company type"): dois cards
  grandes lado a lado (ou empilhados), cada um com ícone ilustrativo,
  título e descrição curta; o selecionado ganha borda e fundo destacados.

## Componentes tocados

- `frontend/app/boas-vindas/page.tsx` — reestruturação de layout (banner →
  duas colunas), remoção do Step "Responsável", migração de campos entre
  Step1 (Dados do Negócio) e Step2 (Endereço), novo seletor de tipo de
  negócio no Step de Operação, categoria "Feriados" no horário, correção
  visual dos selects de horário.
- Componente de step-navigation (sidebar) — novo, extraído do próprio
  `boas-vindas/page.tsx` (hoje o indicador de progresso é só uma barra
  horizontal de abas no topo).
- Integração de CEP (ViaCEP/BrasilAPI) já existe (`page.tsx`, Step2) — só
  precisa disparar `onChange`/`onBlur` automático ao completar 8 dígitos,
  em vez de depender do clique manual na lupa.

## Decisões de arquitetura

1. **4 etapas, não 5.** Remover "Responsável" é possível porque o
   nome/e-mail/senha do gestor já foram coletados no `/cadastro` inicial
   (confirmado lendo o código: `Step3` hoje só reexibe esses dados,
   pré-preenchidos, com senha opcional).
2. **CEP como fonte única do endereço.** Reduz erro de digitação e faz o
   endereço nascer padronizado; Número e Complemento continuam manuais
   porque não vêm da API de CEP.
3. **Tipo de negócio = preset sobre os flags operacionais que já existem.**
   Decidido com o usuário na fase de Tarefas: em vez de um sistema de
   feature-flags novo, cada card de tipo de negócio pré-marca os toggles
   operacionais que já existem e já são lidos pela loja pública e pelas
   telas de configuração (`aceitaConsumoLocal`, `aceitaDelivery`,
   `aceitaRetirada` em `configuracoes`, e `operaHospedado` no modelo
   `Estabelecimento`). Presets:
   - **Restaurante/Bar** — consumo local + retirada (sem delivery, sem
     hospedagem)
   - **Delivery only** — só delivery
   - **Hotel/Hospedagem** — `operaHospedado` + consumo local
   - **Todos os canais** — os quatro flags ligados
   O usuário pode ajustar os toggles manualmente depois, na etapa Operação
   ou em `/admin/configuracoes` — o preset só define o estado inicial.
4. **Categoria "Feriados" é só um horário-padrão, sem calendário de datas.**
   Decidido com o usuário: `dentroDoHorarioFuncionamento`
   (`backend/src/utils/horario.ts`) hoje resolve o dia da semana (chaves
   `'0'`–`'6'`); Feriados adiciona uma chave `'feriado'` com o mesmo formato
   `{ ativo, abre, fecha }`, mas SEM lógica de "hoje é feriado" — fica
   guardado em `configuracoes.horarios.feriado` para uso futuro, não
   aplicado automaticamente no cálculo de aberto/fechado desta feature.
