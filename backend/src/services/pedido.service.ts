import prisma from '../config/database.js';
import { CriarPedidoDTO } from '../types/dto.js';
import { NotFoundError, BadRequestError } from '../types/errors.js';
import { pedidoInclude } from '../utils/prisma-includes.js';
import { getIO, notificarComanda } from '../config/socket.js';
import { logger } from '../utils/logger.js';
import { recalcularTotalComanda } from '../utils/comanda-utils.js';

/** Preço cobrado: o promocional, quando existe e é menor que o cheio (o mesmo que a loja mostra). */
export function precoDeVenda(preco: unknown, precoPromocional: unknown): number {
    const cheio = Number(preco);
    const promo = precoPromocional === null || precoPromocional === undefined ? NaN : Number(precoPromocional);
    return Number.isFinite(promo) && promo > 0 && promo < cheio ? promo : cheio;
}

export class PedidoService {
    /**
     * Criar pedido — atalho que devolve o primeiro pedido gerado (compatível
     * com as rotas antigas). Ver `criarPedidos`: itens de destinos diferentes
     * viram pedidos separados.
     */
    async criarPedido(data: CriarPedidoDTO) {
        const pedidos = await this.criarPedidos(data);
        // Cópia (não Object.assign no próprio pedido): senão pedidosGerados[0]
        // aponta para o objeto que o contém e o JSON da resposta vira circular
        return { ...pedidos[0], pedidosGerados: pedidos };
    }

    /**
     * Cria o(s) pedido(s) de um envio do cliente/garçom. Itens são agrupados
     * pelo destino da categoria (BAR, COZINHA, SOBREMESAS): cada grupo vira um
     * pedido próprio, para cair na tela de produção certa. Antes, o pedido
     * inteiro ia para o destino do PRIMEIRO item (chope + porção → tudo no bar).
     */
    async criarPedidos(data: CriarPedidoDTO) {
        logger.info('Criando novo pedido', { comandaCodigo: data.comandaCodigo });

        // Buscar comanda pelo código (enviado pelo frontend)
        const comanda = await prisma.comanda.findUnique({
            where: { codigo: data.comandaCodigo },
        });

        if (!comanda) {
            throw new NotFoundError('Comanda não encontrada');
        }

        // Buscar todos os produtos em uma única query (evita N+1)
        const produtoIds = data.itens.map((i) => i.produtoId);
        const produtos = await prisma.produto.findMany({
            where: { id: { in: produtoIds }, categoria: { estabelecimentoId: comanda.estabelecimentoId } },
            include: { categoria: true },
        });

        // Validar existência e disponibilidade
        for (const item of data.itens) {
            const produto = produtos.find((p) => p.id === item.produtoId);
            if (!produto) throw new NotFoundError(`Produto ${item.produtoId} não encontrado`);
            if (!produto.disponivel) throw new BadRequestError(`Produto ${produto.nome} não está disponível`);
        }

        // Buscar adicionais de todos os itens em uma única query
        const todosAdicionaisIds = data.itens.flatMap((i) => i.adicionaisIds ?? []);
        const adicionaisMap = new Map<string, { preco: number }>();
        if (todosAdicionaisIds.length > 0) {
            const adicionais = await prisma.adicional.findMany({
                where: { id: { in: todosAdicionaisIds }, disponivel: true },
                select: { id: true, preco: true },
            });
            adicionais.forEach((a) => adicionaisMap.set(a.id, { preco: Number(a.preco) }));
        }

        type Destino = 'BAR' | 'COZINHA' | 'SOBREMESAS';
        const grupos = new Map<Destino, { total: number; itens: any[] }>();

        for (const item of data.itens) {
            const produto = produtos.find((p) => p.id === item.produtoId)!;
            const precoUnitario = precoDeVenda(produto.preco, produto.precoPromocional);
            const precoAdicionais = (item.adicionaisIds ?? []).reduce(
                (sum, id) => sum + (adicionaisMap.get(id)?.preco ?? 0), 0
            );
            const subtotal = (precoUnitario + precoAdicionais) * item.quantidade;
            const destino = produto.categoria.destino as Destino;
            const grupo = grupos.get(destino) ?? { total: 0, itens: [] };
            grupo.total += subtotal;
            grupo.itens.push({
                produtoId: produto.id,
                quantidade: item.quantidade,
                precoUnitario,
                subtotal,
                observacoes: item.observacoes,
                ingredientesRemovidos: item.ingredientesRemovidos ?? [],
                ...(item.adicionaisIds?.length ? {
                    adicionais: {
                        create: item.adicionaisIds
                            .filter((id) => adicionaisMap.has(id))
                            .map((id) => ({
                                adicionalId: id,
                                preco: adicionaisMap.get(id)!.preco,
                            })),
                    },
                } : {}),
            });
            grupos.set(destino, grupo);
        }

        // Numeração sequencial na comanda; tudo numa transação
        const pedidos = await prisma.$transaction(async (tx) => {
            const ultimoPedido = await tx.pedido.findFirst({
                where: { comandaId: comanda.id },
                orderBy: { numeroPedido: 'desc' },
            });
            let numeroPedido = ultimoPedido ? ultimoPedido.numeroPedido + 1 : 1;
            const criados = [];
            for (const [destino, grupo] of grupos) {
                criados.push(await tx.pedido.create({
                    data: {
                        comandaId: comanda.id,
                        numeroPedido: numeroPedido++,
                        status: 'recebido',
                        destino,
                        total: grupo.total,
                        observacoes: data.observacoes,
                        itens: { create: grupo.itens },
                    },
                    include: pedidoInclude,
                }));
            }
            return criados;
        });

        // Emitir evento WebSocket (um por pedido: cada tela de produção recebe o seu)
        try {
            const io = getIO();
            for (const pedido of pedidos) {
                io.to(`estabelecimento:${comanda.estabelecimentoId}`).emit('pedido:novo', pedido);
            }
        } catch (error) {
            logger.warn('Socket.IO não inicializado, evento não enviado', { comandaId: comanda.id });
        }

        await recalcularTotalComanda(comanda.id);
        notificarComanda(comanda.id);

        logger.info('Pedido(s) criado(s) com sucesso', { comandaId: comanda.id, pedidos: pedidos.map((p) => p.numeroPedido) });
        return pedidos;
    }

    /**
     * Buscar pedido por ID
     */
    async buscarPorId(id: string) {
        const pedido = await prisma.pedido.findUnique({
            where: { id },
            include: pedidoInclude,
        });

        if (!pedido) {
            throw new NotFoundError('Pedido não encontrado');
        }

        return pedido;
    }

    /**
     * Transições de status permitidas
     * Estado atual → estados válidos para o próximo
     *
     * 'recebido' → pedido chegou, aguardando aceite do estabelecimento (e,
     * quando aplicável, do pagamento). 'confirmado' é o aceite explícito —
     * pelo garçom (conta aberta, antes do pagamento) ou pela cozinha (pedidos
     * já pagos, ex. delivery via gateway) — e é obrigatório antes do preparo.
     * 'pago' = pagamento confirmado (manual ou via webhook de gateway); a
     * verdade financeira definitiva mora em Comanda.status/Transacao, nunca aqui.
     */
    static readonly TRANSICOES_VALIDAS: Record<string, string[]> = {
        // Consumo local: a área (bar/cozinha) aceita e já inicia o preparo — recebido → em_preparo
        recebido:              ['aguardando_pagamento', 'pago', 'confirmado', 'em_preparo', 'cancelado', 'recusado'],
        aguardando_pagamento:  ['pago', 'cancelado'],
        pago:                  ['confirmado', 'em_preparo', 'cancelado', 'recusado'],
        confirmado:            ['em_preparo', 'cancelado'],
        em_preparo:            ['pronto',     'cancelado'],
        pronto:                ['saiu_para_entrega', 'entregue', 'cancelado'], // saiu_para_entrega para delivery, entregue para local
        saiu_para_entrega:     ['entregue',   'cancelado'],
        entregue:              [],   // estado final — sem mais transições
        cancelado:             [],   // estado final — sem mais transições
        recusado:              [],   // estado final — sem mais transições
    };

    /**
     * Atualizar status do pedido
     */
    async atualizarStatus(id: string, status: string, userId?: string) {
        // Buscar pedido atual
        const pedidoAtual = await prisma.pedido.findUnique({
            where: { id },
            include: { comanda: true },
        });

        if (!pedidoAtual) {
            throw new NotFoundError('Pedido não encontrado');
        }

        // Validar transição
        const transicoes = PedidoService.TRANSICOES_VALIDAS[pedidoAtual.status] ?? [];
        if (!transicoes.includes(status)) {
            throw new BadRequestError(
                `Transição inválida: ${pedidoAtual.status} → ${status}. ` +
                `Permitido: [${transicoes.join(', ') || 'nenhum — estado final'}]`
            );
        }

        // Preparar dados de atualização
        const dataAtualizacao: any = { status };

        if (status === 'pago') {
            dataAtualizacao.pagoAt = new Date();
        } else if (status === 'confirmado') {
            dataAtualizacao.confirmadoAt = new Date();
        } else if (status === 'em_preparo') {
            dataAtualizacao.emPreparoAt = new Date();
            // Aceitar direto no KDS também conta como confirmação
            if (!pedidoAtual.confirmadoAt) dataAtualizacao.confirmadoAt = dataAtualizacao.emPreparoAt;
        } else if (status === 'pronto') {
            dataAtualizacao.prontoAt = new Date();
        } else if (status === 'saiu_para_entrega') {
            dataAtualizacao.saiuParaEntregaAt = new Date();
        } else if (status === 'entregue') {
            dataAtualizacao.entregueAt = new Date();
        } else if (status === 'cancelado') {
            dataAtualizacao.canceladoAt = new Date();
        } else if (status === 'recusado') {
            dataAtualizacao.recusadoAt = new Date();
        }

        // Atualizar pedido
        const pedido = await prisma.pedido.update({
            where: { id },
            data: dataAtualizacao,
            include: pedidoInclude,
        });

        // Registrar histórico
        await prisma.historicoStatusPedido.create({
            data: {
                pedidoId: id,
                statusAnterior: pedidoAtual.status,
                statusNovo: status,
                usuarioId: userId,
            },
        });

        // Emitir evento WebSocket
        try {
            const io = getIO();
            io.to(`estabelecimento:${pedidoAtual.comanda.estabelecimentoId}`).emit(
                'pedido:atualizado',
                pedido
            );
        } catch (error) {
            logger.warn('Socket.IO não inicializado, evento não enviado', { pedidoId: id });
        }

        // Pedido saiu da conta: o total da comanda precisa acompanhar
        if (status === 'cancelado' || status === 'recusado') {
            await recalcularTotalComanda(pedidoAtual.comandaId);
        }
        // Cliente acompanhando a comanda vê o novo status na hora
        notificarComanda(pedidoAtual.comandaId);

        logger.info('Status do pedido atualizado', { pedidoId: id, status });
        return pedido;
    }

    /**
     * Cancelar pedido
     */
    async cancelar(id: string, userId?: string) {
        const pedido = await prisma.pedido.findUnique({
            where: { id },
            include: { comanda: true },
        });

        if (!pedido) {
            throw new NotFoundError('Pedido não encontrado');
        }

        const transicoes = PedidoService.TRANSICOES_VALIDAS[pedido.status] ?? [];
        if (!transicoes.includes('cancelado')) {
            throw new BadRequestError(`Pedido em '${pedido.status}' não pode mais ser cancelado`);
        }

        const pedidoCancelado = await prisma.pedido.update({
            where: { id },
            data: {
                status: 'cancelado',
                canceladoAt: new Date(),
            },
            include: pedidoInclude,
        });

        // Registrar histórico
        await prisma.historicoStatusPedido.create({
            data: {
                pedidoId: id,
                statusAnterior: pedido.status,
                statusNovo: 'cancelado',
                usuarioId: userId,
            },
        });

        // Emitir evento WebSocket
        try {
            const io = getIO();
            io.to(`estabelecimento:${pedido.comanda.estabelecimentoId}`).emit(
                'pedido:cancelado',
                pedidoCancelado
            );
        } catch (error) {
            logger.warn('Socket.IO não inicializado, evento não enviado', { pedidoId: id });
        }

        logger.info('Pedido cancelado', { pedidoId: id });
        return pedidoCancelado;
    }
}

export const pedidoService = new PedidoService();
