import { Router } from 'express';
import * as areaEntregaController from '../controllers/areaEntrega.controller.js';
import { authMiddleware, adminMiddleware } from '../middlewares/auth.middleware.js';

const router = Router();

/** GET  /api/areas-entrega        — admin */
router.get('/', authMiddleware, areaEntregaController.listarAreasEntrega);

/** POST /api/areas-entrega        — admin */
router.post('/', authMiddleware, adminMiddleware, areaEntregaController.criarAreaEntrega);

/** PUT  /api/areas-entrega/:id    — admin */
router.put('/:id', authMiddleware, adminMiddleware, areaEntregaController.atualizarAreaEntrega);

/** DELETE /api/areas-entrega/:id  — admin */
router.delete('/:id', authMiddleware, adminMiddleware, areaEntregaController.deletarAreaEntrega);

export default router;
