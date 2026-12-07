import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

interface TokenPayload {
    id: string;
    workspaces?: Array<{ estabelecimentoId: string; tipo: string; cadastroCompleto?: boolean }>;
}

/**
 * Lê `cadastroCompleto` do workspace ativo (primeiro, mesma convenção de
 * fallback do `auth.middleware.ts` do backend). Retorna `null` quando não dá
 * pra confirmar nada (sem token, token inválido/expirado, JWT_SECRET
 * ausente) — nesses casos o gate deixa passar; quem barra usuário sem login
 * é a checagem client-side existente, não este middleware.
 */
async function lerCadastroCompleto(token: string): Promise<boolean | null> {
    const secret = process.env.JWT_SECRET;
    if (!secret) return null;
    try {
        const { payload } = await jwtVerify(token, new TextEncoder().encode(secret));
        const p = payload as unknown as TokenPayload;
        return p.workspaces?.[0]?.cadastroCompleto ?? null;
    } catch {
        return null;
    }
}

export async function middleware(req: NextRequest) {
    const url = req.nextUrl;
    const hostname = req.headers.get('host') || '';

    // Determinar se estamos acessando um subdomínio de "app." (Painel admin)
    const isAppSubdomain =
        hostname.startsWith('app.') ||
        // Regex opcional para testes locais como app.localhost:3000
        /^app\.(localhost|[\w.-]+)(:\d+)?$/.test(hostname);

    // Se o usuário acessar a URL base / de um subdomínio app...
    if (isAppSubdomain && url.pathname === '/') {
        // Reescrever invisivelmente para /auth/login ou /admin conforme necessário
        // Vamos mandá-lo para a tela de login inicial do sistema
        return NextResponse.rewrite(new URL('/auth/login', req.url));
    }

    // Gate de onboarding: painel exige estabelecimento com cadastro completo.
    // Cobre tanto o redirecionamento logo após login/callback (que sempre
    // navegam pra /admin/dashboard) quanto navegação direta numa sessão já
    // existente.
    if (url.pathname.startsWith('/admin')) {
        const token = req.cookies.get('token')?.value;
        if (token) {
            const cadastroCompleto = await lerCadastroCompleto(token);
            if (cadastroCompleto === false) {
                return NextResponse.redirect(new URL('/boas-vindas', req.url));
            }
        }
    }

    return NextResponse.next();
}

export const config = {
    // Ignorar rotas de API do next, imagens e arquivos estáticos (otimização)
    matcher: [
        '/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
    ],
};
