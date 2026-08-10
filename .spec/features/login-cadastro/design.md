# Design: login-cadastro

## Componentes tocados

**Frontend**
- `frontend/middleware.ts` — ganha a lógica de gate (hoje só faz rewrite de
  subdomínio). Único lugar que decide "vai pro dashboard ou pro wizard",
  cobrindo login, callback OAuth e navegação direta.
- `frontend/app/auth/login/page.tsx` — envia `manterConectado` no body do
  login; passa a gravar o token também em cookie (além do localStorage). O
  redirect pra `/admin/dashboard` continua igual — quem decide se deixa
  passar é o middleware, na navegação seguinte.
- `frontend/app/auth/callback/page.tsx` — mesma gravação em cookie (OAuth).
- `frontend/app/(painel)/layout.tsx` — o banner passa a linkar `/boas-vindas`
  em vez da rota inexistente; a checagem client-side deixa de ser a única
  fonte de verdade (o middleware já barrou antes de chegar aqui).
- `frontend/app/cadastro/page.tsx` e `frontend/app/boas-vindas/page.tsx` —
  os 3 links quebrados (`href="#"`: 1 no cadastro, 2 no wizard) passam a
  abrir o novo componente de modal.
- Novo componente: `TermosModal` — extrai o texto que já existe hoje
  embutido em `boas-vindas/page.tsx:972-985` (Step5), em vez de conteúdo
  novo. Reaproveitado nos dois pontos de entrada (ASM-007).

**Backend**
- `backend/src/services/auth.service.ts` — `login()`/`loginComOAuth()`
  passam a calcular e devolver `cadastroCompleto`; `gerarToken()` ganha um
  parâmetro de prazo variável (7d padrão / 30d com "manter conectado");
  `forgotPassword()` passa a disparar o envio de e-mail em vez de só gerar o
  token.
- Novo: serviço de e-mail (`email.service.ts` ou similar) — wrapper fino
  sobre o SDK do Resend, usado só pelo reset de senha por enquanto.
- `backend/src/controllers/auth.controller.ts` — repassa `manterConectado`
  do body pro service; nenhuma mudança de contrato além disso.

## Decisões de arquitetura

1. **Gate no middleware, não nas páginas.** Um usuário já logado que navega
   direto pra `/admin/*` também precisa ser barrado (AC-005) — só dava pra
   cobrir isso num lugar que roda antes de qualquer página renderizar.
2. **`cadastroCompleto` é calculado, não persistido.** Reaproveita os
   mesmos 8 campos já checados hoje em `(painel)/layout.tsx`. Evita migration
   agora; se no futuro os critérios de "completo" ficarem mais complexos
   (ex.: depender de outra tabela), reavaliar.
3. **Token também em cookie, com `cadastroCompleto` embutido no JWT.**
   `middleware.ts` não lê `localStorage` (é server-side) — precisa de um
   cookie. Em vez do middleware chamar o backend a cada navegação (mais
   lento), o indicador vai dentro do próprio JWT e o middleware só decodifica
   (rápido, sem I/O). Risco óbvio: token ficar desatualizado depois que o
   usuário completa o wizard — resolvido reemitindo um token novo exatamente
   no fim do wizard (AC-014), o único momento em que `cadastroCompleto` muda
   de `false` pra `true`. `localStorage` continua existindo em paralelo (o
   restante do app já lê o token de lá via `Authorization: Bearer`).
   Verificação da assinatura no middleware usa `jose` (nova dependência do
   frontend) — `jsonwebtoken` não roda em Edge Runtime, que é onde o
   middleware do Next.js 14 executa.
4. **JWT único com prazo variável, sem sessão nova.** "Manter conectado" só
   muda o `expiresIn` no momento da assinatura — não introduz refresh token
   nem tabela de sessão.
5. **Resend como serviço de e-mail.** Primeira integração de e-mail
   transacional do projeto; escopo aqui é só o reset de senha — outros
   e-mails (boas-vindas, notificações) ficam para specs futuras que reusem
   o mesmo wrapper.
6. **Modal, não página, para os termos.** Preserva o estado do formulário
   por trás (AC-013) sem navegação/perda de contexto.

## Fluxo de login (visão geral)

```
login/callback bem-sucedido
        │
        ▼
token salvo em cookie + localStorage (claim cadastroCompleto embutido)
        │
        ▼
próxima navegação pra /admin/*: middleware decodifica o cookie
        │
   ┌────┴────┐
   │         │
 false     true
   │         │
   ▼         ▼
/boas-vindas   /admin/dashboard
   │
   ▼ (ao concluir a última etapa)
backend reemite token (cadastroCompleto: true) → cookie + localStorage atualizados
```
