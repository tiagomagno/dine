import { Response } from 'express';
import { AuthRequest } from '../types/express.js';
import { authService } from '../services/auth.service.js';
import { oauthService, OAuthProvider } from '../services/oauth.service.js';
import { asyncHandler } from '../middlewares/error.middleware.js';
import { BadRequestError, NotFoundError } from '../types/errors.js';
import redisClient from '../config/redis.js';
import jwt from 'jsonwebtoken';

import { frontendUrl as urlDoFrontend } from '../utils/frontendUrl.js';
const PROVIDERS_VALIDOS: OAuthProvider[] = ['google', 'microsoft'];
const frontendUrl = () => urlDoFrontend();

/**
 * Login de usuário (admin, garçom, bar, cozinha)
 */
export const login = asyncHandler(async (req: AuthRequest, res: Response) => {
    const resultado = await authService.login(req.body);
    res.json(resultado);
});

/**
 * Logout de usuário - Invalida o token JWT via Redis Blacklist
 */
export const logout = asyncHandler(async (req: AuthRequest, res: Response) => {
    const authHeader = req.headers.authorization;
    if (authHeader) {
        const [, token] = authHeader.split(' ');
        if (token) {
            try {
                const decoded = jwt.decode(token) as any;
                if (decoded && decoded.exp) {
                    const agora = Math.floor(Date.now() / 1000);
                    const ttl = decoded.exp - agora;
                    if (ttl > 0) {
                        await redisClient.set(`bl_${token}`, 'true', 'EX', ttl);
                    }
                }
            } catch (error) {
                console.error('Erro no logout (blacklist):', error);
            }
        }
    }
    res.json({ message: 'Logout realizado com sucesso' });
});

/**
 * Redireciona para a tela de consentimento do provedor OAuth (Google/Microsoft)
 */
export const oauthRedirect = asyncHandler(async (req: AuthRequest, res: Response) => {
    const provider = req.params.provider as OAuthProvider;
    if (!PROVIDERS_VALIDOS.includes(provider)) {
        throw new BadRequestError('Provedor de login inválido');
    }
    const action = req.query.action as string;
    const url = oauthService.construirUrlAutorizacao(provider, action);
    res.redirect(url);
});

/**
 * Callback do provedor OAuth: troca o code, autentica e redireciona de volta
 * ao frontend já com o token (ou com o erro, se algo falhar)
 */
export const oauthCallback = asyncHandler(async (req: AuthRequest, res: Response) => {
    const provider = req.params.provider as OAuthProvider;
    const { code, state, error } = req.query;

    const statePayload = oauthService.validarEstadoEDecodificar(String(state));

    if (!PROVIDERS_VALIDOS.includes(provider) || error || !code || !state || !statePayload.valid) {
        res.redirect(`${frontendUrl()}/auth/login?erro=${encodeURIComponent('Falha na autenticação. Tente novamente.')}`);
        return;
    }

    try {
        const perfil = await oauthService.trocarCodigoPorPerfil(provider, String(code));
        
        try {
            const resultado = await authService.loginComOAuth({ provider, ...perfil });
            res.redirect(`${frontendUrl()}/auth/callback?token=${encodeURIComponent(resultado.token)}`);
        } catch (e: any) {
            if (statePayload.action === 'signup' && (e instanceof NotFoundError || e.message.includes('Nenhuma conta encontrada'))) {
                const lead = await authService.preCadastro({
                    nomeEstabelecimento: perfil.nome,
                    nomeGestor: perfil.nome,
                    email: perfil.email
                });
                res.redirect(`${frontendUrl()}/cadastro?leadToken=${encodeURIComponent(lead.token)}`);
                return;
            }
            throw e;
        }
    } catch (e: any) {
        res.redirect(`${frontendUrl()}/auth/login?erro=${encodeURIComponent(e.message || 'Erro ao autenticar')}`);
    }
});

/**
 * Criar usuário admin (primeiro acesso)
 */
export const register = asyncHandler(async (req: AuthRequest, res: Response) => {
    const resultado = await authService.register(req.body);
    res.status(201).json(resultado);
});

/**
 * Verificar token (buscar usuário atual)
 */
export const me = asyncHandler(async (req: AuthRequest, res: Response) => {
    if (!req.userId) throw new Error('Usuário não autenticado');
    const usuario = await authService.buscarUsuarioAtual(req.userId);
    res.json(usuario);
});

/**
 * Onboarding de novo estabelecimento (self-cadastro)
 */
export const onboarding = asyncHandler(async (req: AuthRequest, res: Response) => {
    const resultado = await authService.onboarding(req.body);
    res.status(201).json(resultado);
});

/**
 * Solicitar recuperação de senha
 */
export const forgotPassword = asyncHandler(async (req: AuthRequest, res: Response) => {
    const { email } = req.body;
    const resultado = await authService.forgotPassword(email);
    res.json(resultado);
});

/**
 * Redefinir senha com token
 */
export const resetPassword = asyncHandler(async (req: AuthRequest, res: Response) => {
    const { token, novaSenha } = req.body;
    const resultado = await authService.resetPassword(token, novaSenha);
    res.json(resultado);
});

/**
 * Atualizar configuração do logado (estabelecimento + usuário)
 */
export const updateEstabelecimento = asyncHandler(async (req: AuthRequest, res: Response) => {
    const userId = req.userId;
    const estabelecimentoId = req.estabelecimentoId;
    if (!userId || !estabelecimentoId) throw new Error('Usuário não autenticado ou loja não selecionada');
    const resultado = await authService.atualizarEstabelecimento(userId, estabelecimentoId, req.body);
    res.json(resultado);
});

/**
 * Criar Pré-Cadastro (Lead da Landing Page)
 */
export const preCadastro = asyncHandler(async (req: AuthRequest, res: Response) => {
    const resultado = await authService.preCadastro(req.body);
    res.status(201).json(resultado);
});

/**
 * Buscar Cadastro pré-criado pelo Token
 */
export const buscarLead = asyncHandler(async (req: AuthRequest, res: Response) => {
    const { token } = req.params;
    const resultado = await authService.buscarLeadPorToken(token);
    res.json(resultado);
});
