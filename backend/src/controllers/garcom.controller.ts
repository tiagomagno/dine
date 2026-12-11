import type { StatusPedido } from '@prisma/client';
import { Response } from 'express';
import { AuthRequest } from '../types/express.js';
import { comandaService, pedidoService, mesaService } from '../services/index.js';
import { asyncHandler } from '../middlewares/error.middleware.js';
import { BadRequestError } from '../types/errors.js';
import prisma from '../config/database.js';
import { logger } from '../utils/logger.js';
import { getIO, isIOInitialized, notificarComanda } from '../config/socket.js';
import { atenderChamado, listarChamados } from '../services/chamado.service.js';

export const listarComandas = asyncHandler(async (req: AuthRequest, res: Response) => {
    const { status, mesaId } = req.query;
    const estabelecimentoId = req.estabelecimentoId || req.user?.estabelecimentoId;

    if (!estabelecimentoId) {
        throw new BadRequestError('Estabelecimento não identificado');
    }

    const where: any = {
        estabelecimentoId,
        status: { in: ['ativa', 'aguardando_pagamento'] as const },
    };

    if (status && typeof status === 'string' && ['ativa', 'fechada', 'aguardando_pagamento', 'cancelada'].includes(status)) {
        where.status = status;
    }

    if (mesaId && typeof mesaId === 'string') {
        where.mesaId = mesaId;
    }

    const comandas = await prisma.comanda.findMany({
        where,
        include: {
            mesaRelacao: true,
            pedidos: {
                // A tela do garçom mostra "2x Chope" — precisa do nome do produto
                include: { itens: { include: { produto: { select: { id: true, nome: true } } } } },
            },
        },
        orderBy: { createdAt: 'desc' },
    });

    res.json(comandas);
});

export const visualizarComanda = asyncHandler(async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const estabelecimentoId = req.estabelecimentoId || req.user?.estabelecimentoId;

    const comanda = await prisma.comanda.findFirst({
        where: { id, estabelecimentoId },
        include: {
            mesaRelacao: true,
            pedidos: {
                include: {
                    itens: {
                        include: { produto: true },
                    },
                },
                orderBy: { createdAt: 'desc' },
            },
        },
    });

    if (!comanda) {
        throw new BadRequestError('Comanda não encontrada');
    }

    res.json(comanda);
});

export const aprovarPedido = asyncHandler(async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const estabelecimentoId = req.estabelecimentoId || req.user?.estabelecimentoId;

    // Verificar se pedido pertence ao estabelecimento
    const pedido = await prisma.pedido.findFirst({
        where: { id, comanda: { estabelecimentoId } },
    });

    if (!pedido) {
        throw new BadRequestError('Pedido não encontrado');
    }

    // Se o pedido está aguardando confirmação de cobrança eletrônica, "aprovar"
    // aqui significa confirmar o pagamento manualmente (garçom conferiu que
    // caiu) — a transição válida nesse caso é para 'pago', não 'confirmado'.
    // Nos demais casos, é o aceite do pedido em si, liberando para a cozinha/bar
    // iniciar o preparo (o pagamento acontece à parte, no fechamento da comanda
    // para o modelo de conta aberta).
    const proximoStatus = pedido.status === 'aguardando_pagamento' ? 'pago' : 'confirmado';
    const pedidoAtualizado = await pedidoService.atualizarStatus(id, proximoStatus, req.userId);

    // Atualizar campos de aprovação
    await prisma.pedido.update({
        where: { id },
        data: {
            aprovadoPor: req.userId,
            aprovadoAt: new Date(),
        },
    });

    logger.info('Pedido aprovado pelo garçom', { pedidoId: id, userId: req.userId });
    res.json(pedidoAtualizado);
});

export const rejeitarPedido = asyncHandler(async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const estabelecimentoId = req.estabelecimentoId || req.user?.estabelecimentoId;

    const pedido = await prisma.pedido.findFirst({
        where: { id, comanda: { estabelecimentoId } },
    });

    if (!pedido) {
        throw new BadRequestError('Pedido não encontrado');
    }

    // Enquanto aguarda confirmação de cobrança eletrônica, "rejeitar" significa
    // cancelar a cobrança/pedido (não é uma recusa de aceite pela cozinha) — a
    // transição válida nesse caso é para 'cancelado', não 'recusado'.
    const statusRejeicao = pedido.status === 'aguardando_pagamento' ? 'cancelado' : 'recusado';
    await pedidoService.atualizarStatus(id, statusRejeicao, req.userId);

    logger.info('Pedido rejeitado pelo garçom', { pedidoId: id, userId: req.userId, status: statusRejeicao });
    res.json({ message: 'Pedido rejeitado' });
});

export const processarPagamento = asyncHandler(async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const { metodoPagamento } = req.body;

    if (!metodoPagamento) {
        throw new BadRequestError('Método de pagamento é obrigatório');
    }

    // Só paga comanda da própria loja (antes bastava o id)
    const estabelecimentoId = req.estabelecimentoId || req.user?.estabelecimentoId;
    if (!estabelecimentoId) throw new BadRequestError('Estabelecimento não identificado');
    const daLoja = await prisma.comanda.findFirst({ where: { id, estabelecimentoId }, select: { id: true } });
    if (!daLoja) throw new BadRequestError('Comanda não encontrada');

    const comanda = await comandaService.pagarManual(id, { metodoPagamento, userId: req.userId });

    logger.info('Pagamento processado pelo garçom', { comandaId: id, metodoPagamento });
    res.json(comanda);
});

/** Mesas da loja com lugares ocupados (para abrir comanda pela equipe) */
export const listarMesas = asyncHandler(async (req: AuthRequest, res: Response) => {
    const estabelecimentoId = req.estabelecimentoId || req.user?.estabelecimentoId;
    if (!estabelecimentoId) throw new BadRequestError('Estabelecimento não identificado');
    const mesas = await prisma.mesa.findMany({
        where: { estabelecimentoId, ativo: true },
        select: {
            id: true, numero: true, capacidade: true,
            _count: { select: { comandas: { where: { status: { in: ['ativa', 'aguardando_pagamento'] } } } } },
        },
        orderBy: { numero: 'asc' },
    });
    res.json(mesas.map((m) => ({ id: m.id, numero: m.numero, capacidade: m.capacidade, ocupados: m._count.comandas })));
});

/**
 * Equipe abre comanda para um cliente (ex.: quem não usa o QR). Com mesa,
 * respeita a capacidade, como no autoatendimento. Celular é opcional aqui.
 */
export const criarComanda = asyncHandler(async (req: AuthRequest, res: Response) => {
    const estabelecimentoId = req.estabelecimentoId || req.user?.estabelecimentoId;
    if (!estabelecimentoId) throw new BadRequestError('Estabelecimento não identificado');

    const nomeCliente = String(req.body?.nomeCliente ?? '').trim();
    const telefoneCliente = String(req.body?.telefoneCliente ?? '').trim();
    const mesaId = req.body?.mesaId ? String(req.body.mesaId) : undefined;
    if (nomeCliente.length < 2) throw new BadRequestError('Informe o nome do cliente');
    if (telefoneCliente && telefoneCliente.replace(/\D/g, '').length < 10) {
        throw new BadRequestError('Celular inválido (use DDD)');
    }

    if (mesaId) {
        const mesa = await prisma.mesa.findFirst({
            where: { id: mesaId, estabelecimentoId, ativo: true },
            select: { id: true, capacidade: true },
        });
        if (!mesa) throw new BadRequestError('Mesa não encontrada');
        if (mesa.capacidade > 0) {
            const abertas = await prisma.comanda.count({
                where: { mesaId, status: { in: ['ativa', 'aguardando_pagamento'] } },
            });
            if (abertas >= mesa.capacidade) {
                throw new BadRequestError('Esta mesa já está com todos os lugares ocupados.');
            }
        }
    }

    const comanda = await comandaService.criarComanda({
        estabelecimentoId,
        nomeCliente,
        telefoneCliente: telefoneCliente || '',
        mesaId,
        tipoComanda: mesaId ? 'mesa' : 'individual',
        formaPagamento: 'final',
    } as any);

    logger.info('Comanda aberta pela equipe', { comandaId: comanda.id, userId: req.userId });
    res.status(201).json(comanda);
});

/**
 * Cancela comanda sem consumo (todos os pedidos recusados/cancelados, ou
 * nenhum). Com consumo, o serviço recusa: o caminho é registrar o pagamento.
 */
export const cancelarComanda = asyncHandler(async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const estabelecimentoId = req.estabelecimentoId || req.user?.estabelecimentoId;
    if (!estabelecimentoId) throw new BadRequestError('Estabelecimento não identificado');
    const daLoja = await prisma.comanda.findFirst({ where: { id, estabelecimentoId }, select: { id: true } });
    if (!daLoja) throw new BadRequestError('Comanda não encontrada');

    const comanda = await comandaService.atualizarStatus(id, 'cancelada');
    logger.info('Comanda cancelada pelo garçom', { comandaId: id, userId: req.userId });
    res.json(comanda);
});

export const fecharComanda = asyncHandler(async (req: AuthRequest, res: Response) => {
    const { id } = req.params;

    const estabelecimentoId = req.estabelecimentoId || req.user?.estabelecimentoId;
    if (!estabelecimentoId) throw new BadRequestError('Estabelecimento não identificado');
    const daLoja = await prisma.comanda.findFirst({ where: { id, estabelecimentoId }, select: { id: true } });
    if (!daLoja) throw new BadRequestError('Comanda não encontrada');

    const comanda = await comandaService.atualizarStatus(id, 'finalizada');

    logger.info('Comanda fechada pelo garçom', { comandaId: id });
    res.json(comanda);
});

// Funções de mesa (implementação simplificada)
export const ajustarCapacidadeMesa = asyncHandler(async (req: AuthRequest, res: Response) => {
    const estabelecimentoId = req.estabelecimentoId || req.user?.estabelecimentoId;
    const { id } = req.params;
    const { capacidade } = req.body;

    if (!estabelecimentoId) {
        throw new BadRequestError('Estabelecimento não identificado');
    }

    if (!capacidade || capacidade <= 0) {
        throw new BadRequestError('Capacidade deve ser maior que zero');
    }

    const mesa = await mesaService.atualizar(id, estabelecimentoId, {
        capacidade: Number(capacidade),
    });

    res.json(mesa);
});

export const listarGruposMesas = asyncHandler(async (_req: AuthRequest, res: Response) => {
    res.json([]);
});

export const criarGrupoMesas = asyncHandler(async (_req: AuthRequest, res: Response) => {
    res.json({ message: 'Not implemented yet' });
});

export const atualizarGrupoMesas = asyncHandler(async (_req: AuthRequest, res: Response) => {
    res.json({ message: 'Not implemented yet' });
});

export const desfazerGrupoMesas = asyncHandler(async (_req: AuthRequest, res: Response) => {
    res.json({ message: 'Not implemented yet' });
});

/** Pedidos de consumo no local de comandas abertas (delivery fica na Expedição) */
function pedidosDoSalao(estabelecimentoId: string, status: StatusPedido[]) {
    return prisma.pedido.findMany({
        where: {
            status: { in: status },
            comanda: {
                estabelecimentoId,
                status: { in: ['ativa', 'aguardando_pagamento', 'paga'] },
                tipoComanda: { not: 'delivery' },
            },
        },
        select: {
            id: true,
            numeroPedido: true,
            status: true,
            destino: true,
            prontoAt: true,
            createdAt: true,
            itens: { select: { quantidade: true, observacoes: true, produto: { select: { nome: true } } } },
            comanda: {
                select: { id: true, codigo: true, nomeCliente: true, mesa: true, mesaRelacao: { select: { numero: true } } },
            },
        },
        orderBy: [{ prontoAt: 'asc' }, { createdAt: 'asc' }],
    });
}

/**
 * Pedidos prontos para o garçom levar à mesa. Mais antigos primeiro (quem esperou mais).
 */
export const listarEntregas = asyncHandler(async (req: AuthRequest, res: Response) => {
    const estabelecimentoId = req.estabelecimentoId || req.user?.estabelecimentoId;
    if (!estabelecimentoId) throw new BadRequestError('Estabelecimento não identificado');

    res.json(await pedidosDoSalao(estabelecimentoId, ['pronto']));
});

/**
 * Pedidos ainda no bar ou na cozinha, só para o garçom acompanhar.
 */
export const listarAndamento = asyncHandler(async (req: AuthRequest, res: Response) => {
    const estabelecimentoId = req.estabelecimentoId || req.user?.estabelecimentoId;
    if (!estabelecimentoId) throw new BadRequestError('Estabelecimento não identificado');

    res.json(await pedidosDoSalao(estabelecimentoId, ['recebido', 'pago', 'confirmado', 'em_preparo']));
});

/**
 * Garçom confirma que levou o pedido à mesa (pronto → entregue).
 * A transição é validada pelo pedidoService.
 */
export const marcarEntregue = asyncHandler(async (req: AuthRequest, res: Response) => {
    const estabelecimentoId = req.estabelecimentoId || req.user?.estabelecimentoId;
    if (!estabelecimentoId) throw new BadRequestError('Estabelecimento não identificado');
    const { id } = req.params;

    const pedido = await prisma.pedido.findFirst({ where: { id, comanda: { estabelecimentoId } }, select: { id: true } });
    if (!pedido) throw new BadRequestError('Pedido não encontrado');

    const atualizado = await pedidoService.atualizarStatus(id, 'entregue', req.userId);
    logger.info('Pedido entregue pelo garçom', { pedidoId: id, userId: req.userId });
    res.json(atualizado);
});

/**
 * Mesas chamando o garçom agora
 */
export const listarChamadosAbertos = asyncHandler(async (req: AuthRequest, res: Response) => {
    const estabelecimentoId = req.estabelecimentoId;
    if (!estabelecimentoId) {
        throw new BadRequestError('Estabelecimento não identificado');
    }
    res.json(listarChamados(estabelecimentoId));
});

/**
 * Garçom assume o chamado: some para todos e o cliente pode chamar de novo
 */
export const atender = asyncHandler(async (req: AuthRequest, res: Response) => {
    const estabelecimentoId = req.estabelecimentoId;
    const { comandaId } = req.params;
    if (!estabelecimentoId) {
        throw new BadRequestError('Estabelecimento não identificado');
    }
    // A chave é a loja do token: não alcança chamado de outra casa
    if (atenderChamado(estabelecimentoId, comandaId)) {
        notificarComanda(comandaId);
        if (isIOInitialized()) getIO().to(`estabelecimento:${estabelecimentoId}`).emit('garcom:atendido', { comandaId });
    }
    res.json({ ok: true });
});
