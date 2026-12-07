import { Response } from 'express';
import { AuthRequest } from '../types/express.js';
import { comandaService } from '../services/comanda.service.js';
import { asyncHandler } from '../middlewares/error.middleware.js';
import { NotFoundError, BadRequestError } from '../types/errors.js';
import prisma from '../config/database.js';

/** Rotas internas da comanda: só a equipe da loja dona da comanda. */
async function garantirComandaDaLoja(id: string, req: AuthRequest) {
    const estabelecimentoId = req.estabelecimentoId || req.user?.estabelecimentoId;
    if (!estabelecimentoId) throw new BadRequestError('Estabelecimento não identificado');
    const comanda = await prisma.comanda.findFirst({ where: { id, estabelecimentoId }, select: { id: true } });
    // 404 também para comanda de outra loja: não revela que o id existe
    if (!comanda) throw new NotFoundError('Comanda não encontrada');
}

/**
 * Criar nova comanda
 */
export const criarComanda = asyncHandler(async (req: AuthRequest, res: Response) => {
    const comanda = await comandaService.criarComanda(req.body);
    res.status(201).json(comanda);
});

/**
 * Buscar comanda por código
 */
export const buscarComandaPorCodigo = asyncHandler(async (req: AuthRequest, res: Response) => {
    const { codigo } = req.params;
    const comanda = await comandaService.buscarPorCodigo(codigo);
    res.json(comanda);
});

/**
 * Buscar comanda por ID
 */
export const buscarComanda = asyncHandler(async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    await garantirComandaDaLoja(id, req);
    const comanda = await comandaService.buscarPorId(id);
    res.json(comanda);
});

/**
 * Listar comandas ativas
 */
export const listarComandasAtivas = asyncHandler(async (req: AuthRequest, res: Response) => {
    // Sempre a loja do token (antes vinha da query e qualquer um listava qualquer loja)
    const estabelecimentoId = req.estabelecimentoId || req.user?.estabelecimentoId;
    if (!estabelecimentoId) throw new BadRequestError('Estabelecimento não identificado');

    const comandas = await comandaService.listarAtivas(estabelecimentoId);
    res.json(comandas);
});

/**
 * Atualizar status da comanda
 */
export const atualizarStatusComanda = asyncHandler(async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const { status } = req.body;
    await garantirComandaDaLoja(id, req);

    const comanda = await comandaService.atualizarStatus(id, status);
    res.json(comanda);
});

/**
 * Listar pedidos da comanda
 */
export const listarPedidosComanda = asyncHandler(async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    await garantirComandaDaLoja(id, req);
    const pedidos = await comandaService.listarPedidos(id);
    res.json(pedidos);
});
