import { Response } from 'express';
import { AuthRequest } from '../types/express.js';
import { pedidoService } from '../services/pedido.service.js';
import { asyncHandler } from '../middlewares/error.middleware.js';
import { BadRequestError } from '../types/errors.js';
import prisma from '../config/database.js';
import { pedidoInclude } from '../utils/prisma-includes.js';
import { logger } from '../utils/logger.js';

const STATUS_NOVOS = ['recebido', 'pago', 'confirmado'];

/**
 * Listar pedidos para a cozinha (Kanban)
 */
export const listarPedidos = asyncHandler(async (req: AuthRequest, res: Response) => {
    const estabelecimentoId = req.estabelecimentoId || req.user?.estabelecimentoId;
    const { destino, status } = req.query;

    if (!estabelecimentoId) {
        throw new BadRequestError('Estabelecimento não identificado');
    }

    // Filtros de status para Kanban
    const statusFiltro = status
        ? [status as string]
        : [...STATUS_NOVOS, 'em_preparo', 'pronto'];

    const pedidos = await prisma.pedido.findMany({
        where: {
            comanda: {
                estabelecimentoId,
                status: {
                    in: ['ativa', 'paga'],
                },
            },
            status: {
                in: statusFiltro as any[],
            },
            ...(destino && { destino: destino as any }),
        },
        include: pedidoInclude,
        orderBy: {
            createdAt: 'asc', // Mais antigos primeiro
        },
    });

    // Agrupar por status para Kanban
    // "novos" cobre recebido/pago (aguardando aceite) e confirmado (aceito,
    // aguardando início do preparo) — o card decide a ação certa por status.
    const kanban = {
        novos: pedidos.filter((p) => STATUS_NOVOS.includes(p.status)),
        emPreparo: pedidos.filter((p) => p.status === 'em_preparo'),
        prontos: pedidos.filter((p) => p.status === 'pronto'),
    };

    res.json(kanban);
});

/**
 * Atualizar status do pedido
 * A validação de transição em si é responsabilidade do pedidoService
 * (fonte única de verdade) — aqui só restringimos quais status esta tela pode setar.
 */
export const atualizarStatusPedido = asyncHandler(async (req: AuthRequest, res: Response) => {
    const estabelecimentoId = req.estabelecimentoId || req.user?.estabelecimentoId;
    const { id } = req.params;
    const { status } = req.body;

    if (!estabelecimentoId) {
        throw new BadRequestError('Estabelecimento não identificado');
    }

    if (!status) {
        throw new BadRequestError('Status é obrigatório');
    }

    // Validar status permitidos nesta tela
    const statusPermitidos = ['confirmado', 'em_preparo', 'pronto', 'entregue', 'recusado'];
    if (!statusPermitidos.includes(status)) {
        throw new BadRequestError(
            `Status inválido. Permitidos: ${statusPermitidos.join(', ')}`
        );
    }

    // Buscar pedido e verificar ownership
    const pedido = await prisma.pedido.findFirst({
        where: {
            id,
            comanda: {
                estabelecimentoId,
            },
        },
    });

    if (!pedido) {
        throw new BadRequestError('Pedido não encontrado ou não pertence a este estabelecimento');
    }

    // Atualizar usando o serviço (valida a transição)
    const pedidoAtualizado = await pedidoService.atualizarStatus(id, status, req.userId);

    logger.info('Status do pedido atualizado pela cozinha', {
        pedidoId: id,
        status,
        userId: req.userId,
    });

    res.json(pedidoAtualizado);
});

/**
 * Obter estatísticas da cozinha
 */
export const obterEstatisticas = asyncHandler(async (req: AuthRequest, res: Response) => {
    const estabelecimentoId = req.estabelecimentoId || req.user?.estabelecimentoId;

    if (!estabelecimentoId) {
        throw new BadRequestError('Estabelecimento não identificado');
    }

    const [novos, emPreparo, prontos, entreguesHoje] = await Promise.all([
        // Pedidos novos (aguardando aceite ou já confirmados, aguardando preparo)
        prisma.pedido.count({
            where: {
                comanda: { estabelecimentoId, status: { in: ['ativa', 'paga'] } },
                status: { in: STATUS_NOVOS as any[] },
            },
        }),
        // Pedidos em preparo
        prisma.pedido.count({
            where: {
                comanda: { estabelecimentoId, status: { in: ['ativa', 'paga'] } },
                status: 'em_preparo',
            },
        }),
        // Pedidos prontos
        prisma.pedido.count({
            where: {
                comanda: { estabelecimentoId, status: { in: ['ativa', 'paga'] } },
                status: 'pronto',
            },
        }),
        // Pedidos entregues hoje
        prisma.pedido.count({
            where: {
                comanda: { estabelecimentoId },
                status: 'entregue',
                entregueAt: {
                    gte: new Date(new Date().setHours(0, 0, 0, 0)),
                },
            },
        }),
    ]);

    res.json({
        novos,
        emPreparo,
        prontos,
        entreguesHoje,
        total: novos + emPreparo + prontos,
    });
});
