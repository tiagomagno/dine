import { Router } from 'express';
import * as comandaController from '../controllers/comanda.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';
import {
    criarComandaSchema,
    buscarComandaSchema,
    buscarComandaPorCodigoSchema,
    atualizarStatusComandaSchema,
} from '../schemas/comanda.schema.js';

const router = Router();

// Públicas: só o que a loja do cliente usa (abrir comanda pelo QR e ver a
// própria comanda pelo código). O resto é da equipe da loja dona da comanda.
const equipe = [authMiddleware, requireRole('garcom', 'cozinha', 'bar', 'admin')];
const gestaoComanda = [authMiddleware, requireRole('garcom', 'admin')];

/**
 * @route POST /api/comandas
 * @desc Criar nova comanda
 * @access Public
 */
router.post('/', validate(criarComandaSchema), comandaController.criarComanda);

/**
 * @route GET /api/comandas/codigo/:codigo
 * @desc Buscar comanda por código
 * @access Public
 */
router.get('/codigo/:codigo', validate(buscarComandaPorCodigoSchema), comandaController.buscarComandaPorCodigo);

/**
 * @route GET /api/comandas/:id
 * @desc Buscar comanda por ID
 * @access Private (equipe da loja)
 */
router.get('/:id', ...equipe, validate(buscarComandaSchema), comandaController.buscarComanda);

/**
 * @route GET /api/comandas/:id/pedidos
 * @desc Listar pedidos da comanda
 * @access Private (equipe da loja)
 */
router.get('/:id/pedidos', ...equipe, validate(buscarComandaSchema), comandaController.listarPedidosComanda);

/**
 * @route GET /api/comandas
 * @desc Listar comandas ativas da loja do token
 * @access Private (equipe da loja)
 */
router.get('/', ...equipe, comandaController.listarComandasAtivas);

/**
 * @route PATCH /api/comandas/:id/status
 * @desc Atualizar status da comanda
 * @access Private (garçom/gestor da loja)
 */
router.patch('/:id/status', ...gestaoComanda, validate(atualizarStatusComandaSchema), comandaController.atualizarStatusComanda);

export default router;
