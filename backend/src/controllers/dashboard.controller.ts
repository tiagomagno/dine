import { Request, Response } from 'express';
import prisma from '../config/database.js';
import { pedidoInclude } from '../utils/prisma-includes.js';

/**
 * Pedido que entra no faturamento: não cancelado/recusado e de comanda já
 * paga/finalizada. Como o cliente paga na casa, o pedido em si costuma ficar
 * "entregue" — o que confirma a venda é o fechamento da comanda. Mesma regra
 * para a Receita Total e o gráfico dos 7 dias, para os números baterem.
 */
export function pedidoFaturado(estabelecimentoId: string) {
    return {
        status: { notIn: ['cancelado', 'recusado'] as ('cancelado' | 'recusado')[] },
        comanda: { estabelecimentoId, status: { in: ['paga', 'finalizada'] as ('paga' | 'finalizada')[] } },
    };
}

// ─── Analytics Avançados ──────────────────────────────────────────────────────

export const getAnalytics = async (req: Request, res: Response) => {
    try {
        const estabelecimentoId = (req as any).user?.estabelecimentoId;
        if (!estabelecimentoId) return res.status(400).json({ message: 'Estabelecimento não identificado' });

        const hoje = new Date();
        const inicioHoje = new Date(hoje); inicioHoje.setHours(0, 0, 0, 0);
        const inicio7Dias = new Date(hoje); inicio7Dias.setDate(hoje.getDate() - 6); inicio7Dias.setHours(0, 0, 0, 0);
        const inicio30Dias = new Date(hoje); inicio30Dias.setDate(hoje.getDate() - 29); inicio30Dias.setHours(0, 0, 0, 0);

        // ── 1. Receita por canal (30 dias) ──────────────────────────────────────
        const comandas30Dias = await prisma.comanda.findMany({
            where: { estabelecimentoId, status: { in: ['paga', 'finalizada'] }, createdAt: { gte: inicio30Dias } },
            select: { tipoComanda: true, pedidos: { select: { total: true, status: true } } },
        });

        let receitaMesa = 0, pedidosMesa = 0, receitaDelivery = 0, pedidosDelivery = 0;
        for (const c of comandas30Dias) {
            const total = c.pedidos.filter(p => p.status !== 'cancelado').reduce((s, p) => s + Number(p.total), 0);
            if (c.tipoComanda === 'delivery') { receitaDelivery += total; pedidosDelivery++; }
            else { receitaMesa += total; pedidosMesa++; }
        }

        // ── 2. Evolução diária (últimos 7 dias) ────────────────────────────────
        const pedidosSemana = await prisma.pedido.findMany({
            where: {
                ...pedidoFaturado(estabelecimentoId),
                createdAt: { gte: inicio7Dias },
            },
            select: { total: true, createdAt: true },
        });

        const evolucao: Record<string, number> = {};
        for (let i = 6; i >= 0; i--) {
            const d = new Date(hoje); d.setDate(hoje.getDate() - i);
            const key = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
            evolucao[key] = 0;
        }
        for (const p of pedidosSemana) {
            const key = new Date(p.createdAt).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
            if (key in evolucao) evolucao[key] += Number(p.total);
        }

        // ── 3. Taxa de recompra (30 dias) ──────────────────────────────────────
        const clientesComPedidos = await prisma.cliente.findMany({
            where: { estabelecimentoId, comandas: { some: { createdAt: { gte: inicio30Dias } } } },
            select: { _count: { select: { comandas: true } } },
        });
        const totalClientes30d = clientesComPedidos.length;
        const recorrentesCount = clientesComPedidos.filter(c => c._count.comandas > 1).length;
        const taxaRecompra = totalClientes30d > 0 ? (recorrentesCount / totalClientes30d) * 100 : 0;

        // ── 4. LTV médio ────────────────────────────────────────────────────────
        const todosClientes = await prisma.cliente.findMany({
            where: { estabelecimentoId },
            select: {
                comandas: {
                    where: { status: { in: ['paga', 'finalizada'] } },
                    select: { pedidos: { select: { total: true }, where: { status: { notIn: ['cancelado'] } } } },
                },
            },
        });
        const ltvTotal = todosClientes.reduce((sum, c) => {
            const gasto = c.comandas.reduce((s, cmd) => s + cmd.pedidos.reduce((ps, p) => ps + Number(p.total), 0), 0);
            return sum + gasto;
        }, 0);
        const ltv = todosClientes.length > 0 ? ltvTotal / todosClientes.length : 0;

        // ── 5. Top 5 clientes (gasto total) ────────────────────────────────────
        const topClientesRaw = await prisma.cliente.findMany({
            where: { estabelecimentoId },
            select: {
                nome: true, telefone: true,
                comandas: {
                    where: { status: { in: ['paga', 'finalizada'] } },
                    select: { pedidos: { select: { total: true }, where: { status: { notIn: ['cancelado'] } } } },
                },
            },
            take: 50,
        });

        const topClientes = topClientesRaw
            .map(c => ({
                nome: c.nome,
                telefone: c.telefone,
                totalGasto: c.comandas.reduce((s, cmd) => s + cmd.pedidos.reduce((ps, p) => ps + Number(p.total), 0), 0),
                totalPedidos: c.comandas.length,
            }))
            .sort((a, b) => b.totalGasto - a.totalGasto)
            .slice(0, 5);

        // ── 6. Taxa de chargeback / reembolso ──────────────────────────────────
        const totalTransacoes30d = await prisma.transacao.count({
            where: { comanda: { estabelecimentoId }, criadoAt: { gte: inicio30Dias } },
        });
        const chargebacks30d = await prisma.transacao.count({
            where: { comanda: { estabelecimentoId }, criadoAt: { gte: inicio30Dias }, status: { in: ['chargeback', 'reembolsado'] } },
        });
        const taxaChargeback = totalTransacoes30d > 0 ? (chargebacks30d / totalTransacoes30d) * 100 : 0;

        return res.json({
            canais: { mesa: { receita: receitaMesa, pedidos: pedidosMesa }, delivery: { receita: receitaDelivery, pedidos: pedidosDelivery } },
            evolucaoDiaria: Object.entries(evolucao).map(([data, receita]) => ({ data, receita })),
            taxaRecompra: Number(taxaRecompra.toFixed(1)),
            ltv: Number(ltv.toFixed(2)),
            topClientes,
            taxaChargeback: Number(taxaChargeback.toFixed(2)),
        });
    } catch (error) {
        console.error('Erro no getAnalytics:', error);
        return res.status(500).json({ message: 'Erro ao buscar analytics' });
    }
};

/** Início do período de agregação do dashboard — 'hoje' (padrão) | 'mes' | 'ano' */
export function inicioDoPeriodo(periodo: unknown): Date {
    const agora = new Date();
    if (periodo === 'ano') {
        return new Date(agora.getFullYear(), 0, 1);
    }
    if (periodo === 'mes') {
        return new Date(agora.getFullYear(), agora.getMonth(), 1);
    }
    const inicioHoje = new Date(agora);
    inicioHoje.setHours(0, 0, 0, 0);
    return inicioHoje;
}

export const getDashboardStats = async (req: Request, res: Response) => {
    try {
        const estabelecimentoId = (req as any).user?.estabelecimentoId;

        if (!estabelecimentoId) {
            return res.status(400).json({ message: 'Estabelecimento não identificado' });
        }

        const periodo = ['hoje', 'mes', 'ano'].includes(String(req.query.periodo)) ? String(req.query.periodo) : 'hoje';
        const today = inicioDoPeriodo(periodo);

        // 1. Receita total do período (Pedidos Pagos)
        const pedidosHoje = await prisma.pedido.findMany({
            where: {
                ...pedidoFaturado(estabelecimentoId),
                createdAt: {
                    gte: today
                },
            },
            select: {
                total: true
            }
        });

        const receitaTotal = pedidosHoje.reduce((acc: number, pedido: any) => acc + Number(pedido.total), 0);
        const totalPedidos = pedidosHoje.length;
        const ticketMedio = totalPedidos > 0 ? receitaTotal / totalPedidos : 0;

        // 2. Tipos de comandas do período
        const comandasHoje = await prisma.comanda.findMany({
            where: {
                estabelecimentoId,
                createdAt: {
                    gte: today
                }
            },
            select: {
                tipoComanda: true
            }
        });

        const salao = comandasHoje.filter((c: any) => c.tipoComanda === 'mesa' || c.tipoComanda === 'individual').length;
        const paraLevar = comandasHoje.filter((c: any) => c.tipoComanda === 'delivery').length;

        // 3. Comandas Ativas
        const comandasAtivas = await prisma.comanda.count({
            where: {
                estabelecimentoId,
                status: 'ativa'
            }
        });

        // 4. Produtos em Alta
        // (Agrupamento via groupBy do Prisma ou puxando top 5 itens dos pedidos do período)
        const itensHoje = await prisma.pedidoItem.groupBy({
            by: ['produtoId'],
            where: {
                pedido: {
                    comanda: { estabelecimentoId },
                    createdAt: { gte: today }
                }
            },
            _sum: {
                quantidade: true
            },
            orderBy: {
                _sum: {
                    quantidade: 'desc'
                }
            },
            take: 5
        });

        const nomesProdutosConfig = await prisma.produto.findMany({
            where: {
                id: { in: itensHoje.map((i: any) => i.produtoId) }
            },
            select: { id: true, nome: true }
        });

        const produtosEmAlta = itensHoje.map((item: any) => ({
            nome: nomesProdutosConfig.find((p: any) => p.id === item.produtoId)?.nome || 'Produto Indefinido',
            pedidos: item._sum.quantidade || 0
        }));

        // 5. Estoque Esgotado
        const estoqueEsgotadoDb = await prisma.produto.findMany({
            where: {
                categoria: { estabelecimentoId },
                estoqueControlado: true,
                quantidadeEstoque: { lte: 0 },
                disponivel: true
            },
            select: { nome: true },
            take: 10
        });

        const estoqueEsgotado = estoqueEsgotadoDb.map((p: any) => ({
            nome: p.nome,
            disponivelEm: 'Indisponível'
        }));

        // 6. Avaliações (Média)
        const avaliacoesDb = await prisma.avaliacao.findMany({
            where: {
                estabelecimentoId
            },
            select: {
                notaAtendimento: true,
                notaComida: true,
            }
        });

        const totalAvaliacoes = avaliacoesDb.length;
        const mediaAtendimento = totalAvaliacoes > 0 ? avaliacoesDb.reduce((acc: number, av: any) => acc + av.notaAtendimento, 0) / totalAvaliacoes : 0;
        const mediaComida = totalAvaliacoes > 0 ? avaliacoesDb.reduce((acc: number, av: any) => acc + av.notaComida, 0) / totalAvaliacoes : 0;

        return res.json({
            periodo,
            receitaTotal,
            totalPedidos,
            salao,
            paraLevar,
            ticketMedio,
            comandasAtivas,
            produtosEmAlta,
            estoqueEsgotado,
            avaliacoes: {
                total: totalAvaliacoes,
                mediaAtendimento: Number(mediaAtendimento.toFixed(1)),
                mediaComida: Number(mediaComida.toFixed(1))
            }
        });
    } catch (error) {
        console.error('Erro no getDashboardStats:', error);
        return res.status(500).json({ message: 'Erro ao buscar métricas do dashboard' });
    }
};

/**
 * Lista os pedidos mais recentes do estabelecimento, de qualquer destino/status
 * — usada tanto pelo widget "Pedidos recentes" do dashboard quanto pela visão
 * consolidada de pedidos do admin.
 */
export const listarPedidosRecentes = async (req: Request, res: Response) => {
    try {
        const estabelecimentoId = (req as any).user?.estabelecimentoId;
        if (!estabelecimentoId) {
            return res.status(400).json({ message: 'Estabelecimento não identificado' });
        }

        const limit = Math.min(Number(req.query.limit) || 8, 100);
        const statusParam = typeof req.query.status === 'string' ? req.query.status.split(',') : undefined;
        // ?abertas=1 → só pedidos de comandas ainda em andamento. Uma comanda já
        // paga/finalizada não pede atenção, mesmo com pedido parado em "recebido".
        const soAbertas = req.query.abertas === '1' || req.query.abertas === 'true';
        // ?desde=<ISO> → só pedidos movimentados a partir dessa data (histórico do dia)
        const desde = typeof req.query.desde === 'string' ? new Date(req.query.desde) : null;
        const filtroDesde = desde && !Number.isNaN(desde.getTime()) ? { updatedAt: { gte: desde } } : {};

        const pedidos = await prisma.pedido.findMany({
            where: {
                comanda: {
                    estabelecimentoId,
                    ...(soAbertas && { status: { in: ['ativa', 'aguardando_pagamento'] } }),
                },
                ...(statusParam && { status: { in: statusParam as any[] } }),
                ...filtroDesde,
            },
            include: {
                ...pedidoInclude,
                comanda: {
                    include: {
                        ...pedidoInclude.comanda.include,
                        enderecoEntrega: true,
                    },
                },
            },
            orderBy: desde ? { updatedAt: 'desc' } : { createdAt: 'desc' },
            take: limit,
        });

        return res.json(pedidos);
    } catch (error) {
        console.error('Erro no listarPedidosRecentes:', error);
        return res.status(500).json({ message: 'Erro ao buscar pedidos recentes' });
    }
};

/**
 * Avaliações para o modal da Visão geral: só o necessário (notas, comentário,
 * data, mesa/comanda) — sem dados pessoais do cliente nem do usuário.
 * Fica fora do módulo Relacionamento (a nota média é do núcleo).
 */
export const listarAvaliacoesResumo = async (req: Request, res: Response) => {
    try {
        const estabelecimentoId = (req as any).user?.estabelecimentoId;
        if (!estabelecimentoId) return res.status(400).json({ message: 'Estabelecimento não identificado' });

        const avaliacoes = await prisma.avaliacao.findMany({
            where: { estabelecimentoId },
            select: {
                id: true,
                notaAtendimento: true,
                notaComida: true,
                comentario: true,
                createdAt: true,
                comanda: { select: { codigo: true, mesaRelacao: { select: { numero: true } } } },
            },
            orderBy: { createdAt: 'desc' },
            take: 100,
        });
        return res.json(avaliacoes);
    } catch (error) {
        console.error('Erro no listarAvaliacoesResumo:', error);
        return res.status(500).json({ message: 'Erro ao buscar avaliações' });
    }
};
