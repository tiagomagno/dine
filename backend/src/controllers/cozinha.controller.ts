import { Response } from 'express';
import { AuthRequest } from '../types/express.js';
import { pedidoService } from '../services/pedido.service.js';
import { asyncHandler } from '../middlewares/error.middleware.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../types/errors.js';
import { notificarCardapio } from '../config/socket.js';
import type { DestinoCategoria } from '@prisma/client';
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

/**
 * Áreas que cada função pode esgotar: o bar cuida só do bar; a cozinha cuida da
 * cozinha e das sobremesas; o gestor, de tudo.
 */
function areasDaFuncao(tipo?: string): DestinoCategoria[] {
    if (tipo === 'bar') return ['BAR'];
    if (tipo === 'cozinha') return ['COZINHA', 'SOBREMESAS'];
    return ['BAR', 'COZINHA', 'SOBREMESAS'];
}

/**
 * Itens do cardápio da área, com o estado "disponível / esgotado"
 */
export const listarProdutos = asyncHandler(async (req: AuthRequest, res: Response) => {
    const estabelecimentoId = req.estabelecimentoId;
    if (!estabelecimentoId) {
        throw new BadRequestError('Estabelecimento não identificado');
    }

    const areas = areasDaFuncao(req.userTipo);
    const destino = areas.find((a) => a === req.query.destino);
    if (!destino) {
        throw new ForbiddenError('Essa área não é da sua função');
    }

    const produtos = await prisma.produto.findMany({
        where: { categoria: { estabelecimentoId, destino, ativo: true } },
        select: { id: true, nome: true, disponivel: true, categoria: { select: { nome: true } } },
        orderBy: [{ categoria: { ordem: 'asc' } }, { ordem: 'asc' }, { nome: 'asc' }],
    });

    res.json(produtos);
});

/**
 * Esgotar ou repor um item. Só mexe no campo "disponivel"; preço, nome e o
 * resto do cadastro continuam sendo do gestor.
 */
export const definirDisponibilidade = asyncHandler(async (req: AuthRequest, res: Response) => {
    const estabelecimentoId = req.estabelecimentoId;
    const { id } = req.params;
    const { disponivel } = req.body;

    if (!estabelecimentoId) {
        throw new BadRequestError('Estabelecimento não identificado');
    }
    if (typeof disponivel !== 'boolean') {
        throw new BadRequestError('Informe se o item está disponível');
    }

    const produto = await prisma.produto.findFirst({
        where: { id, categoria: { estabelecimentoId, destino: { in: areasDaFuncao(req.userTipo) } } },
        select: { id: true },
    });
    if (!produto) {
        throw new NotFoundError('Item não encontrado na sua área');
    }

    const atualizado = await prisma.produto.update({
        where: { id },
        data: { disponivel },
        select: { id: true, nome: true, disponivel: true },
    });
    notificarCardapio(estabelecimentoId);

    logger.info('Disponibilidade alterada pela produção', { produtoId: id, disponivel, userId: req.userId });
    res.json(atualizado);
});
