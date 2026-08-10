import { Router } from 'express';
import * as bannerController from '../controllers/banner.controller.js';
import { authMiddleware, adminMiddleware } from '../middlewares/auth.middleware.js';

const router = Router();

/** GET  /api/banners        — admin */
router.get('/', authMiddleware, bannerController.listarBanners);

/** POST /api/banners        — admin */
router.post('/', authMiddleware, adminMiddleware, bannerController.criarBanner);

/** PUT  /api/banners/reordenar — admin (precisa vir antes de /:id) */
router.put('/reordenar', authMiddleware, adminMiddleware, bannerController.reordenarBanners);

/** PUT  /api/banners/:id    — admin */
router.put('/:id', authMiddleware, adminMiddleware, bannerController.atualizarBanner);

/** DELETE /api/banners/:id  — admin */
router.delete('/:id', authMiddleware, adminMiddleware, bannerController.deletarBanner);

export default router;
