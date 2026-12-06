import { Router } from 'express';
import * as transacaoController from '../controllers/transacao.controller.js';
import { authMiddleware, adminMiddleware } from '../middlewares/auth.middleware.js';
import { requireFeature } from '../middlewares/feature.middleware.js';

const router = Router();

/** GET  /api/transacoes/:comandaId  — listar transações de uma comanda (admin) */
router.get('/:comandaId', authMiddleware, transacaoController.listarPorComanda);

/** POST /api/transacoes             — criar transação (admin) */
router.post('/', authMiddleware, adminMiddleware, transacaoController.criar);

/** PATCH /api/transacoes/:id/status — atualizar status (admin) */
router.patch('/:id/status', authMiddleware, adminMiddleware, transacaoController.atualizarStatus);

/**
 * POST /api/transacoes/webhook/:provedor — webhook de gateway (público).
 * Só este endpoint depende de pagamento online: o registro manual de
 * pagamento na casa (caixa: PIX/dinheiro/cartão) usa as rotas acima e é núcleo.
 */
router.post('/webhook/:provedor', requireFeature('pagamentos_online'), transacaoController.webhook);

export default router;
