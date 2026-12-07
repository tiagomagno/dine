import { Router } from 'express';
import { authMiddleware } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../middlewares/error.middleware.js';
import { getFeatureFlags } from '../services/featureFlag.service.js';

const router = Router();

/**
 * @route GET /api/features/publico
 * @desc Mesmo estado das features, sem login — usado pela loja pública
 *       (QR Code da mesa) para esconder delivery, cupom, pagamento online
 *       e avaliação quando esses módulos estão desligados. Não expõe nada
 *       sensível: só chave → ligado/desligado.
 * @access Public
 */
router.get('/publico', asyncHandler(async (_req, res) => {
    const flags = await getFeatureFlags();
    res.json(flags);
}));

/**
 * @route GET /api/features
 * @desc Estado atual das features para o cliente logado montar o próprio menu
 * @access Private (qualquer usuário autenticado)
 */
router.get('/', authMiddleware, asyncHandler(async (_req, res) => {
    const flags = await getFeatureFlags();
    res.json(flags);
}));

export default router;
