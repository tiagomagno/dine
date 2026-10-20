import { Router } from 'express';
import * as usuarioController from '../controllers/usuario.controller.js';
import { authMiddleware, adminMiddleware } from '../middlewares/auth.middleware.js';
import { requireFeature } from '../middlewares/feature.middleware.js';

const router = Router();
router.use(requireFeature('gestao'));

/** GET  /api/usuarios        — admin */
router.get('/', authMiddleware, adminMiddleware, usuarioController.listarUsuarios);

/** POST /api/usuarios        — admin */
router.post('/', authMiddleware, adminMiddleware, usuarioController.criarUsuario);

/** PUT  /api/usuarios/:id    — admin */
router.put('/:id', authMiddleware, adminMiddleware, usuarioController.atualizarUsuario);

/** DELETE /api/usuarios/:id  — admin */
router.delete('/:id', authMiddleware, adminMiddleware, usuarioController.deletarUsuario);

export default router;
