import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { BadRequestError, UnauthorizedError } from '../types/errors.js';

export type OAuthProvider = 'google' | 'microsoft';

interface ProviderConfig {
    authUrl: string;
    tokenUrl: string;
    scope: string;
    clientId?: string;
    clientSecret?: string;
    redirectUri: string;
}

interface PerfilOAuth {
    providerId: string;
    email: string;
    nome: string;
}

function obterConfig(provider: OAuthProvider): ProviderConfig {
    const backendUrl = process.env.BACKEND_URL || `http://localhost:${process.env.PORT || 3001}`;

    if (provider === 'google') {
        return {
            authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
            tokenUrl: 'https://oauth2.googleapis.com/token',
            scope: 'openid email profile',
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            redirectUri: process.env.GOOGLE_REDIRECT_URI || `${backendUrl}/api/auth/oauth/google/callback`,
        };
    }

    if (provider === 'microsoft') {
        return {
            authUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
            tokenUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
            scope: 'openid email profile User.Read',
            clientId: process.env.MICROSOFT_CLIENT_ID,
            clientSecret: process.env.MICROSOFT_CLIENT_SECRET,
            redirectUri: process.env.MICROSOFT_REDIRECT_URI || `${backendUrl}/api/auth/oauth/microsoft/callback`,
        };
    }

    throw new BadRequestError('Provedor de login inválido');
}

class OAuthService {
    /**
     * Gera um `state` auto-verificável (JWT curto) para proteção CSRF do fluxo
     * OAuth, sem depender de cookies/sessão — consistente com o resto da API,
     * que é stateless (Bearer JWT).
     */
    gerarEstado(action?: string): string {
        const jwtSecret = process.env.JWT_SECRET;
        if (!jwtSecret) throw new Error('JWT_SECRET não configurado');
        const payload: any = { nonce: crypto.randomUUID() };
        if (action) payload.action = action;
        return jwt.sign(payload, jwtSecret, { expiresIn: '5m' });
    }

    validarEstado(state: string): boolean {
        const jwtSecret = process.env.JWT_SECRET;
        if (!jwtSecret) return false;
        try {
            jwt.verify(state, jwtSecret);
            return true;
        } catch {
            return false;
        }
    }

    validarEstadoEDecodificar(state: string): { valid: boolean; action?: string } {
        const jwtSecret = process.env.JWT_SECRET;
        if (!jwtSecret) return { valid: false };
        try {
            const decoded = jwt.verify(state, jwtSecret) as any;
            return { valid: true, action: decoded.action };
        } catch {
            return { valid: false };
        }
    }

    construirUrlAutorizacao(provider: OAuthProvider, action?: string): string {
        const config = obterConfig(provider);
        if (!config.clientId) {
            if (process.env.NODE_ENV !== 'production') {
                // Mock redirect para ambiente de desenvolvimento local
                return `${config.redirectUri}?code=MOCK_CODE_${provider.toUpperCase()}&state=${this.gerarEstado(action)}`;
            }
            throw new BadRequestError(`Login com ${provider === 'google' ? 'Google' : 'Microsoft'} ainda não está configurado neste ambiente`);
        }

        const params = new URLSearchParams({
            client_id: config.clientId,
            redirect_uri: config.redirectUri,
            response_type: 'code',
            scope: config.scope,
            state: this.gerarEstado(action),
            prompt: 'select_account',
        });

        return `${config.authUrl}?${params.toString()}`;
    }

    /**
     * Troca o `code` recebido no callback pelo perfil do usuário. A troca é
     * feita servidor-a-servidor (autenticada com client_secret), então o
     * id_token retornado já vem de um canal confiável — não precisa de
     * verificação de assinatura adicional, só decodificação.
     */
    async trocarCodigoPorPerfil(provider: OAuthProvider, code: string): Promise<PerfilOAuth> {
        // Mock de perfil para testes locais caso o mock redirect tenha sido acionado
        if (code.startsWith('MOCK_CODE_') && process.env.NODE_ENV !== 'production') {
            return {
                providerId: `mock-${provider}-id-123`,
                email: `tester.${provider}@exemplo.com`,
                nome: `Usuário Teste (${provider === 'google' ? 'Google' : 'Microsoft'})`,
            };
        }

        const config = obterConfig(provider);
        if (!config.clientId || !config.clientSecret) {
            throw new BadRequestError(`Login com ${provider === 'google' ? 'Google' : 'Microsoft'} ainda não está configurado neste ambiente`);
        }

        const body = new URLSearchParams({
            code,
            client_id: config.clientId,
            client_secret: config.clientSecret,
            redirect_uri: config.redirectUri,
            grant_type: 'authorization_code',
        });

        const tokenRes = await fetch(config.tokenUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: body.toString(),
        });

        if (!tokenRes.ok) {
            throw new UnauthorizedError('Não foi possível validar a autenticação com o provedor');
        }

        const tokenData = await tokenRes.json() as { id_token?: string; access_token?: string };
        if (!tokenData.id_token) {
            throw new UnauthorizedError('Resposta inválida do provedor de login');
        }

        const claims = jwt.decode(tokenData.id_token) as Record<string, any> | null;
        if (!claims) {
            throw new UnauthorizedError('Não foi possível ler os dados do provedor de login');
        }

        if (provider === 'google') {
            if (!claims.email || claims.email_verified !== true) {
                throw new UnauthorizedError('E-mail do Google não verificado');
            }
            return { providerId: String(claims.sub), email: claims.email, nome: claims.name || claims.email };
        }

        // Microsoft: contas pessoais nem sempre trazem `email` confiável no id_token,
        // então buscamos o e-mail verificado direto na Graph API com o access_token.
        let email: string | undefined = claims.email;
        if (!email && tokenData.access_token) {
            const graphRes = await fetch('https://graph.microsoft.com/v1.0/me', {
                headers: { Authorization: `Bearer ${tokenData.access_token}` },
            });
            if (graphRes.ok) {
                const perfil = await graphRes.json() as { mail?: string; userPrincipalName?: string };
                email = perfil.mail || perfil.userPrincipalName;
            }
        }
        email = email || claims.preferred_username;

        if (!email) {
            throw new UnauthorizedError('Não foi possível obter o e-mail da conta Microsoft');
        }

        return { providerId: String(claims.oid || claims.sub), email, nome: claims.name || email };
    }
}

export const oauthService = new OAuthService();
