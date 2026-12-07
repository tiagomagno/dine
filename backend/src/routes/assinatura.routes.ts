import { Router } from 'express';
import { getPlanos, statusAssinatura, assinarPlano } from '../controllers/assinatura.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';

const router = Router();

// Endpoint público para listar planos na landing page ou dashboard
router.get('/planos', getPlanos);

// ---- Rotas Protegidas ----
router.use(authMiddleware);

// Retorna status atual da assinatura do estabelecimento do gestor logado
router.get('/meustatus', statusAssinatura);

// Inicia sessão de checkout
router.post('/assinar', assinarPlano);

export default router;
