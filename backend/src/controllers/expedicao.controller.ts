import { Response } from 'express';
import { AuthRequest } from '../types/express.js';
import { pedidoService } from '../services/pedido.service.js';
import { asyncHandler } from '../middlewares/error.middleware.js';
import { BadRequestError } from '../types/errors.js';
import prisma from '../config/database.js';
import { pedidoInclude } from '../utils/prisma-includes.js';
import { logger } from '../utils/logger.js';

/**
 * Listar pedidos para a tela de Expedição (Kanban 2 colunas)
 * Coluna 1 — Prontos (saíram da cozinha/bar, aguardando conferência)
 * Coluna 2 — Saiu para Entrega (em conferência / embalagem / a caminho)
 */
export const listarPedidos = asyncHandler(async (req: AuthRequest, res: Response) => {
    const estabelecimentoId = req.estabelecimentoId || req.user?.estabelecimentoId;
    if (!estabelecimentoId) throw new BadRequestError('Estabelecimento não identificado');

    const pedidos = await prisma.pedido.findMany({
        where: {
            comanda: {
                estabelecimentoId,
                status: { in: ['ativa', 'paga'] },
            },
            status: { in: ['pronto', 'saiu_para_entrega'] },
        },
        include: pedidoInclude,
        orderBy: { createdAt: 'asc' },
    });

    res.json({
        prontos:          pedidos.filter(p => p.status === 'pronto'),
        saiuParaEntrega:  pedidos.filter(p => p.status === 'saiu_para_entrega'),
    });
});

/**
 * Atualizar status do pedido via expedição
 * Transições permitidas: pronto → saiu_para_entrega | saiu_para_entrega → entregue
 * A validação de transição em si é responsabilidade do pedidoService
 * (fonte única de verdade) — aqui só restringimos quais status esta tela pode setar.
 */
export const atualizarStatus = asyncHandler(async (req: AuthRequest, res: Response) => {
    const estabelecimentoId = req.estabelecimentoId || req.user?.estabelecimentoId;
    const { id } = req.params;
    const { status } = req.body;

    if (!estabelecimentoId) throw new BadRequestError('Estabelecimento não identificado');
    if (!status) throw new BadRequestError('Status é obrigatório');

    const statusPermitidos = ['saiu_para_entrega', 'entregue', 'cancelado'];
    if (!statusPermitidos.includes(status)) {
        throw new BadRequestError(`Status inválido. Permitidos: ${statusPermitidos.join(', ')}`);
    }

    const pedido = await prisma.pedido.findFirst({
        where: { id, comanda: { estabelecimentoId } },
    });
    if (!pedido) throw new BadRequestError('Pedido não encontrado');

    const pedidoAtualizado = await pedidoService.atualizarStatus(id, status, req.userId);

    logger.info('Status atualizado pela expedição', { pedidoId: id, status });
    res.json(pedidoAtualizado);
});
