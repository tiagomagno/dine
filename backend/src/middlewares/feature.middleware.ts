import { Response, NextFunction } from 'express';
import { AuthRequest } from '../types/express.js';
import { isFeatureEnabled, FeatureKey } from '../services/featureFlag.service.js';

/**
 * Bloqueia a rota quando a feature está desativada globalmente pelo
 * superadmin (painel /superadmin/configuracoes). Usado só em rotas
 * dedicadas a um módulo opcional — nunca no fluxo essencial de
 * Pedidos/Cardápio/Mesas, que é sempre ligado.
 */
export function requireFeature(chave: FeatureKey) {
    return async (_req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
        const habilitada = await isFeatureEnabled(chave);
        if (!habilitada) {
            res.status(403).json({ error: 'Funcionalidade desativada nesta conta.' });
            return;
        }
        next();
    };
}
