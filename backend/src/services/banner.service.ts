import prisma from '../config/database.js';
import { BadRequestError, NotFoundError } from '../types/errors.js';

export class BannerService {
    // ─── Loja pública ───────────────────────────────────────────────────────────

    /** Banners ativos e dentro da vigência, para exibição no carrossel da loja */
    async listarAtivos(estabelecimentoId: string) {
        const agora = new Date();
        const banners = await prisma.banner.findMany({
            where: {
                estabelecimentoId,
                ativo: true,
                OR: [{ dataInicio: null }, { dataInicio: { lte: agora } }],
            },
            orderBy: { ordem: 'asc' },
        });
        return banners.filter((b) => !b.dataFim || b.dataFim >= agora);
    }

    // ─── Admin CRUD ───────────────────────────────────────────────────────────

    async listar(estabelecimentoId: string) {
        return prisma.banner.findMany({
            where: { estabelecimentoId },
            orderBy: { ordem: 'asc' },
        });
    }

    async criar(estabelecimentoId: string, data: {
        imagemUrl: string; titulo?: string; subtitulo?: string; cupomCodigo?: string;
        linkUrl?: string; dataInicio?: string; dataFim?: string;
    }) {
        if (!data.imagemUrl) throw new BadRequestError('imagemUrl é obrigatória');

        const maiorOrdem = await prisma.banner.findFirst({
            where: { estabelecimentoId },
            orderBy: { ordem: 'desc' },
            select: { ordem: true },
        });

        return prisma.banner.create({
            data: {
                estabelecimentoId,
                imagemUrl: data.imagemUrl,
                titulo: data.titulo || null,
                subtitulo: data.subtitulo || null,
                cupomCodigo: data.cupomCodigo || null,
                linkUrl: data.linkUrl || null,
                dataInicio: data.dataInicio ? new Date(data.dataInicio) : null,
                dataFim: data.dataFim ? new Date(data.dataFim) : null,
                ordem: (maiorOrdem?.ordem ?? -1) + 1,
            },
        });
    }

    async atualizar(id: string, estabelecimentoId: string, data: Partial<{
        imagemUrl: string; titulo: string; subtitulo: string; cupomCodigo: string;
        linkUrl: string; ativo: boolean; dataInicio: string | null; dataFim: string | null;
    }>) {
        const banner = await prisma.banner.findFirst({ where: { id, estabelecimentoId } });
        if (!banner) throw new NotFoundError('Banner não encontrado');

        const { dataInicio, dataFim, ...resto } = data;
        return prisma.banner.update({
            where: { id },
            data: {
                ...resto,
                ...(dataInicio !== undefined && { dataInicio: dataInicio ? new Date(dataInicio) : null }),
                ...(dataFim !== undefined && { dataFim: dataFim ? new Date(dataFim) : null }),
            },
        });
    }

    async deletar(id: string, estabelecimentoId: string) {
        const banner = await prisma.banner.findFirst({ where: { id, estabelecimentoId } });
        if (!banner) throw new NotFoundError('Banner não encontrado');
        await prisma.banner.delete({ where: { id } });
    }

    /** Reordena a lista completa de banners do estabelecimento pela ordem de `ids` */
    async reordenar(estabelecimentoId: string, ids: string[]) {
        const banners = await prisma.banner.findMany({ where: { estabelecimentoId, id: { in: ids } } });
        if (banners.length !== ids.length) throw new BadRequestError('Lista de banners inválida');

        await prisma.$transaction(
            ids.map((id, index) => prisma.banner.update({ where: { id }, data: { ordem: index } }))
        );
        return this.listar(estabelecimentoId);
    }
}

export const bannerService = new BannerService();
