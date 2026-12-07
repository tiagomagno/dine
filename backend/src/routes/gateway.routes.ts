import { Router } from 'express';
import { salvarCredenciais, verCredenciais } from '../controllers/gateway.controller.js';
import { authMiddleware, adminMiddleware } from '../middlewares/auth.middleware.js';

const router = Router();

// Todas as rotas de gateway exigem autenticação e papel de admin (gestor) —
// credenciais de pagamento nunca podem ser lidas/alteradas por outros papéis
// (cozinha, bar, garçom, entregador), mesmo que autenticados.
router.use(authMiddleware, adminMiddleware);

// Endpoint para visualizar quais gateways estão configurados (com chaves sensíveis mascaradas)
router.get('/meus-gateways', verCredenciais);

// Endpoint para salvar ou atualizar a configuração de um gateway
router.post('/salvar', salvarCredenciais);

export default router;
