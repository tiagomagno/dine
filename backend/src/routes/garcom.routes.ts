import { Router } from 'express';
import { authMiddleware } from '../middlewares/auth.middleware.js';
import { requireGarcom } from '../middlewares/role.middleware.js';
import * as garcomController from '../controllers/garcom.controller.js';

const router = Router();

// Todas as rotas requerem autenticação e role de garçom (ou admin)
router.use(authMiddleware, requireGarcom);

/**
 * @route GET /api/garcom/comandas
 * @desc Listar comandas ativas (filtros: mesaId, status)
 * @access Private (Garçom)
 */
router.get('/comandas', garcomController.listarComandas);

/**
 * @route GET /api/garcom/comandas/:id
 * @desc Visualizar detalhes de uma comanda
 * @access Private (Garçom)
 */
router.get('/comandas/:id', garcomController.visualizarComanda);

/**
 * @route GET /api/garcom/entregas
 * @desc Pedidos prontos aguardando o garçom levar à mesa
 * @access Private (Garçom)
 */
router.get('/entregas', garcomController.listarEntregas);

/**
 * @route GET /api/garcom/andamento
 * @desc Pedidos no bar/cozinha, para acompanhamento
 * @access Private (Garçom)
 */
router.get('/andamento', garcomController.listarAndamento);

/**
 * @route GET /api/garcom/chamados
 * @desc Mesas chamando o garçom
 */
router.get('/chamados', garcomController.listarChamadosAbertos);

/**
 * @route POST /api/garcom/chamados/:comandaId/atender
 * @desc Garçom assume o chamado
 */
router.post('/chamados/:comandaId/atender', garcomController.atender);

/**
 * @route POST /api/garcom/pedidos/:id/entregue
 * @desc Garçom marca o pedido como entregue na mesa
 * @access Private (Garçom)
 */
router.post('/pedidos/:id/entregue', garcomController.marcarEntregue);

/**
 * @route POST /api/garcom/pedidos/:id/aprovar
 * @desc Aprovar pedido
 * @access Private (Garçom)
 */
router.post('/pedidos/:id/aprovar', garcomController.aprovarPedido);

/**
 * @route POST /api/garcom/pedidos/:id/rejeitar
 * @desc Rejeitar pedido
 * @access Private (Garçom)
 */
router.post('/pedidos/:id/rejeitar', garcomController.rejeitarPedido);

/**
 * @route POST /api/garcom/comandas/:id/pagar
 * @desc Processar pagamento imediato
 * @access Private (Garçom)
 */
router.post('/comandas/:id/pagar', garcomController.processarPagamento);

/**
 * @route POST /api/garcom/comandas/:id/fechar
 * @desc Fechar comanda
 * @access Private (Garçom)
 */
router.post('/comandas/:id/fechar', garcomController.fecharComanda);

/**
 * @route POST /api/garcom/comandas/:id/cancelar
 * @desc Cancelar comanda sem consumo (pedidos todos recusados/cancelados)
 * @access Private (Garçom)
 */
router.post('/comandas/:id/cancelar', garcomController.cancelarComanda);

/**
 * @route POST /api/garcom/comandas
 * @desc Equipe abre comanda para um cliente (mesa opcional, celular opcional)
 * @access Private (Garçom)
 */
router.post('/comandas', garcomController.criarComanda);

/**
 * @route GET /api/garcom/mesas
 * @desc Mesas da loja com lugares ocupados
 * @access Private (Garçom)
 */
router.get('/mesas', garcomController.listarMesas);

/**
 * @route PUT /api/garcom/mesas/:id/capacidade
 * @desc Ajustar capacidade de uma mesa
 * @access Private (Garçom)
 */
router.put('/mesas/:id/capacidade', garcomController.ajustarCapacidadeMesa);

/**
 * @route GET /api/garcom/grupos-mesa
 * @desc Listar grupos de mesas
 * @access Private (Garçom)
 */
router.get('/grupos-mesa', garcomController.listarGruposMesas);

/**
 * @route POST /api/garcom/grupos-mesa
 * @desc Criar grupo de mesas para evento
 * @access Private (Garçom)
 */
router.post('/grupos-mesa', garcomController.criarGrupoMesas);

/**
 * @route PUT /api/garcom/grupos-mesa/:id
 * @desc Atualizar grupo (adicionar/remover mesas)
 * @access Private (Garçom)
 */
router.put('/grupos-mesa/:id', garcomController.atualizarGrupoMesas);

/**
 * @route DELETE /api/garcom/grupos-mesa/:id
 * @desc Desfazer agrupamento
 * @access Private (Garçom)
 */
router.delete('/grupos-mesa/:id', garcomController.desfazerGrupoMesas);

export default router;
