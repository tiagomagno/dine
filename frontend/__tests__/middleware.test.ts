// @vitest-environment node
// (o gate roda em Edge Runtime, mais próximo de Node puro que de jsdom —
// jsdom tem um Uint8Array de outro realm, o que quebra `instanceof` dentro
// do jose)
import { describe, it, expect, beforeAll } from 'vitest';
import { NextRequest } from 'next/server';
import { SignJWT } from 'jose';
import { middleware } from '../middleware';

const SECRET = 'segredo-de-teste-para-o-middleware';

async function criarToken(cadastroCompleto: boolean | undefined) {
    const workspaces =
        cadastroCompleto === undefined ? undefined : [{ estabelecimentoId: 'e1', tipo: 'admin', cadastroCompleto }];
    return new SignJWT({ id: 'u1', workspaces })
        .setProtectedHeader({ alg: 'HS256' })
        .setExpirationTime('1h')
        .sign(new TextEncoder().encode(SECRET));
}

function requestPara(pathname: string, token?: string) {
    const headers: Record<string, string> = {};
    if (token) headers.cookie = `token=${token}`;
    return new NextRequest(`http://localhost:3000${pathname}`, { headers });
}

describe('middleware — gate de onboarding', () => {
    beforeAll(() => {
        process.env.JWT_SECRET = SECRET;
    });

    it('redireciona /admin/* para /boas-vindas quando cadastroCompleto é false @spec:AC-001 @spec:AC-005', async () => {
        const token = await criarToken(false);
        const res = await middleware(requestPara('/admin/dashboard', token));

        expect(res?.status).toBe(307);
        expect(res?.headers.get('location')).toBe('http://localhost:3000/boas-vindas');
    });

    it('deixa passar pra /admin/* quando cadastroCompleto é true @spec:AC-002', async () => {
        const token = await criarToken(true);
        const res = await middleware(requestPara('/admin/dashboard', token));

        // NextResponse.next() não seta Location nem redireciona
        expect(res?.headers.get('location')).toBeNull();
    });

    it('deixa passar quando não há cookie de token (login/sessão é responsabilidade de outra checagem)', async () => {
        const res = await middleware(requestPara('/admin/dashboard'));
        expect(res?.headers.get('location')).toBeNull();
    });

    it('deixa passar quando o token é inválido (assinado com outro segredo)', async () => {
        const tokenInvalido = await new SignJWT({ id: 'u1', workspaces: [{ estabelecimentoId: 'e1', tipo: 'admin', cadastroCompleto: false }] })
            .setProtectedHeader({ alg: 'HS256' })
            .setExpirationTime('1h')
            .sign(new TextEncoder().encode('outro-segredo-completamente-diferente'));

        const res = await middleware(requestPara('/admin/dashboard', tokenInvalido));
        expect(res?.headers.get('location')).toBeNull();
    });

    it('não mexe em rotas fora de /admin', async () => {
        const token = await criarToken(false);
        const res = await middleware(requestPara('/boas-vindas', token));
        expect(res?.headers.get('location')).toBeNull();
    });
});
