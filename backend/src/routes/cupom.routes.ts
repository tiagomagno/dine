import { Router } from 'express';
import * as cupomController from '../controllers/cupom.controller.js';
import { authMiddleware, adminMiddleware } from '../middlewares/auth.middleware.js';
import { requireFeature } from '../middlewares/feature.middleware.js';

const router = Router();

/** POST /api/cupons/validar — público (cliente Dine Go), nunca bloqueado por feature */
router.post('/validar', cupomController.validarCupom);

/** GET  /api/cupons        — admin */
router.get('/', authMiddleware, requireFeature('relacionamento'), cupomController.listarCupons);

/** POST /api/cupons        — admin */
router.post('/', authMiddleware, adminMiddleware, requireFeature('relacionamento'), cupomController.criarCupom);

/** PUT  /api/cupons/:id    — admin */
router.put('/:id', authMiddleware, adminMiddleware, requireFeature('relacionamento'), cupomController.atualizarCupom);

/** DELETE /api/cupons/:id  — admin */
router.delete('/:id', authMiddleware, adminMiddleware, requireFeature('relacionamento'), cupomController.deletarCupom);

export default router;
