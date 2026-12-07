import prisma from '../config/database.js';
import { BadRequestError, NotFoundError } from '../types/errors.js';

export interface TaxaResolvida {
    disponivel: boolean;
    taxaEntrega: number;
    pedidoMinimo: number | null;
    tempoEstimadoMin: number | null;
    mensagem?: string;
}

export class AreaEntregaService {
    /**
     * Resolve a taxa de entrega para um bairro.
     * Se o estabelecimento ainda não configurou nenhuma área, mantém o
     * comportamento legado (taxa fixa vinda de `configuracoes.taxaEntrega`,
     * repassada pelo chamador) para não quebrar quem não usa a feature.
     * Se já existem áreas configuradas, o bairro precisa estar coberto.
     */
    async resolverTaxa(estabelecimentoId: string, bairro: string | undefined, taxaLegado: number): Promise<TaxaResolvida> {
        const areas = await prisma.areaEntrega.findMany({
            where: { estabelecimentoId, ativo: true },
        });

        if (areas.length === 0) {
            return { disponivel: true, taxaEntrega: taxaLegado, pedidoMinimo: null, tempoEstimadoMin: null };
        }

        const bairroNormalizado = (bairro || '').trim().toLowerCase();
        const area = areas.find((a) => a.bairro.trim().toLowerCase() === bairroNormalizado);

        if (!area) {
            return {
                disponivel: false,
                taxaEntrega: 0,
                pedidoMinimo: null,
                tempoEstimadoMin: null,
                mensagem: `Não realizamos entregas no bairro "${bairro || ''}". Áreas atendidas: ${areas.map((a) => a.bairro).join(', ')}`,
            };
        }

        return {
            disponivel: true,
            taxaEntrega: Number(area.taxaEntrega),
            pedidoMinimo: area.pedidoMinimo ? Number(area.pedidoMinimo) : null,
            tempoEstimadoMin: area.tempoEstimadoMin,
        };
    }

    // ─── Admin CRUD ───────────────────────────────────────────────────────────

    async listar(estabelecimentoId: string) {
        return prisma.areaEntrega.findMany({
            where: { estabelecimentoId },
            orderBy: { bairro: 'asc' },
        });
    }

    async criar(estabelecimentoId: string, data: {
        bairro: string; taxaEntrega: number; pedidoMinimo?: number; tempoEstimadoMin: number;
    }) {
        if (!data.bairro || data.taxaEntrega === undefined || data.tempoEstimadoMin === undefined) {
            throw new BadRequestError('bairro, taxaEntrega e tempoEstimadoMin são obrigatórios');
        }
        const existente = await prisma.areaEntrega.findUnique({
            where: { estabelecimentoId_bairro: { estabelecimentoId, bairro: data.bairro } },
        });
        if (existente) throw new BadRequestError('Já existe uma área de entrega cadastrada para este bairro');

        return prisma.areaEntrega.create({
            data: {
                estabelecimentoId,
                bairro: data.bairro,
                taxaEntrega: data.taxaEntrega,
                pedidoMinimo: data.pedidoMinimo ?? null,
                tempoEstimadoMin: data.tempoEstimadoMin,
            },
        });
    }

    async atualizar(id: string, estabelecimentoId: string, data: Partial<{
        bairro: string; taxaEntrega: number; pedidoMinimo: number; tempoEstimadoMin: number; ativo: boolean;
    }>) {
        const area = await prisma.areaEntrega.findFirst({ where: { id, estabelecimentoId } });
        if (!area) throw new NotFoundError('Área de entrega não encontrada');
        return prisma.areaEntrega.update({
            where: { id },
            data,
        });
    }

    async deletar(id: string, estabelecimentoId: string) {
        const area = await prisma.areaEntrega.findFirst({ where: { id, estabelecimentoId } });
        if (!area) throw new NotFoundError('Área de entrega não encontrada');
        await prisma.areaEntrega.delete({ where: { id } });
    }
}

export const areaEntregaService = new AreaEntregaService();
