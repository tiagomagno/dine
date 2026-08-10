import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { UnauthorizedError, ForbiddenError } from '../types/errors.js';
import { TipoUsuario } from '@prisma/client';
import redisClient from '../config/redis.js';

// Re-exportar AuthRequest para uso em outros middlewares
export type { AuthRequest } from '../types/express.js';
import type { AuthRequest } from '../types/express.js';

interface JwtPayload {
    id: string;
    workspaces: Array<{
        estabelecimentoId: string;
        tipo: TipoUsuario;
    }>;
}

interface ClienteJwtPayload {
    clienteId: string;
    estabelecimentoId: string;
    scope: 'cliente';
}

/**
 * Middleware para verificar autenticação JWT
 */
export const authMiddleware = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader) {
            return next(new UnauthorizedError('Token não fornecido'));
        }

        const [, token] = authHeader.split(' ');

        if (!token) {
            return next(new UnauthorizedError('Token inválido'));
        }

        // Verificar na blacklist do Redis
        const isBlacklisted = await redisClient.get(`bl_${token}`);
        if (isBlacklisted) {
            return next(new UnauthorizedError('Token revogado (Sessão encerrada)'));
        }

        const jwtSecret = process.env.JWT_SECRET;
        if (!jwtSecret) {
            return res.status(500).json({
                error: 'Erro de configuração do servidor',
            });
        }

        const decoded = jwt.verify(token, jwtSecret) as JwtPayload;

        // O Frontend deve enviar o ID do estabelecimento ativo
        const reqEstabId = req.headers['x-estabelecimento-id'] as string;
        
        let activeWorkspace;
        if (reqEstabId) {
            activeWorkspace = decoded.workspaces.find(w => w.estabelecimentoId === reqEstabId);
            if (!activeWorkspace) {
                return next(new ForbiddenError('Você não tem acesso a este estabelecimento'));
            }
        } else if (decoded.workspaces && decoded.workspaces.length > 0) {
            // Fallback para o primeiro workspace se o header não for enviado (transição)
            activeWorkspace = decoded.workspaces[0];
        }

        // Adicionar dados do usuário na requisição
        req.userId = decoded.id;
        req.userTipo = activeWorkspace ? activeWorkspace.tipo : ('cliente' as any);
        req.estabelecimentoId = activeWorkspace ? activeWorkspace.estabelecimentoId : undefined;
        req.user = {
            id: decoded.id,
            tipo: req.userTipo as TipoUsuario,
            estabelecimentoId: req.estabelecimentoId,
        };

        next();
    } catch (error) {
        if (error instanceof Error && (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError')) {
            return next(new UnauthorizedError('Token inválido ou expirado'));
        }
        return next(error);
    }
};

/**
 * Middleware para verificar se usuário é admin
 */
export const adminMiddleware = (req: AuthRequest, _res: Response, next: NextFunction) => {
    if (req.userTipo !== 'admin') {
        return next(new ForbiddenError('Acesso negado. Apenas administradores'));
    }
    next();
};

/**
 * Middleware para verificar se usuário é garçom ou admin
 */
export const garcomMiddleware = (req: AuthRequest, _res: Response, next: NextFunction) => {
    if (req.userTipo !== 'garcom' && req.userTipo !== 'admin') {
        return next(new ForbiddenError('Acesso negado. Apenas garçons ou administradores'));
    }
    next();
};

/**
 * Middleware para verificar se usuário é da cozinha, bar ou admin
 */
export const preparoMiddleware = (req: AuthRequest, _res: Response, next: NextFunction) => {
    if (!req.userTipo || !['cozinha', 'bar', 'admin'].includes(req.userTipo as string)) {
        return next(new ForbiddenError('Acesso negado. Apenas cozinha, bar ou administradores'));
    }
    next();
};

/**
 * Middleware de autenticação do cliente final (delivery).
 * Token próprio (escopo 'cliente'), emitido em registrarCliente/loginCliente —
 * nunca deve ser aceito por rotas do painel operacional, e vice-versa.
 */
export const clienteAuthMiddleware = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader) {
            return next(new UnauthorizedError('Token não fornecido'));
        }

        const [, token] = authHeader.split(' ');
        if (!token) {
            return next(new UnauthorizedError('Token inválido'));
        }

        // Verificar na blacklist do Redis
        const isBlacklisted = await redisClient.get(`bl_${token}`);
        if (isBlacklisted) {
            return next(new UnauthorizedError('Token revogado (Sessão encerrada)'));
        }

        const jwtSecret = process.env.JWT_SECRET;
        if (!jwtSecret) {
            return res.status(500).json({ error: 'Erro de configuração do servidor' });
        }

        const decoded = jwt.verify(token, jwtSecret) as ClienteJwtPayload;
        if (decoded.scope !== 'cliente') {
            return next(new UnauthorizedError('Token inválido'));
        }

        req.clienteId = decoded.clienteId;
        req.clienteEstabelecimentoId = decoded.estabelecimentoId;

        next();
    } catch (error) {
        if (error instanceof Error && (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError')) {
            return next(new UnauthorizedError('Token inválido ou expirado'));
        }
        return next(error);
    }
};
