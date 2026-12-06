import { Router } from 'express';
import * as produtoController from '../controllers/produto.controller.js';
import prisma from '../config/database.js';
import { asyncHandler } from '../middlewares/error.middleware.js';
import { areaEntregaService } from '../services/areaEntrega.service.js';
import { bannerService } from '../services/banner.service.js';
import { lojaDestaquesService } from '../services/lojaDestaques.service.js';

const router = Router();

async function resolverTaxaEntregaPublica(estabelecimentoId: string | null, bairro: unknown) {
    if (!estabelecimentoId) return null;
    const estab = await prisma.estabelecimento.findUnique({
        where: { id: estabelecimentoId, ativo: true },
        select: { id: true, configuracoes: true },
    });
    if (!estab) return null;

    const cfg = (estab.configuracoes && typeof estab.configuracoes === 'object') ? estab.configuracoes as Record<string, unknown> : {};
    const taxaLegado = typeof cfg.taxaEntrega === 'number' ? cfg.taxaEntrega : parseFloat(String(cfg.taxaEntrega ?? '0')) || 0;

    return areaEntregaService.resolverTaxa(estab.id, bairro as string | undefined, taxaLegado);
}

/**
 * @route GET /api/cardapio/estabelecimentos
 * @desc Listar estabelecimentos ativos (público) - para montar links do cardápio
 * @access Public
 */
router.get('/estabelecimentos', asyncHandler(async (_req, res) => {
    const estabelecimentos = await prisma.estabelecimento.findMany({
        where: { ativo: true },
        select: { id: true, nome: true, slug: true },
        orderBy: { nome: 'asc' },
    });
    res.json(estabelecimentos);
}));

/**
 * @route GET /api/cardapio/estabelecimento/:id
 * @desc Detalhes públicos de um estabelecimento
 * @access Public
 */
router.get('/estabelecimento/:id', asyncHandler(async (req, res) => {
    const { id } = req.params;
    const estab = await prisma.estabelecimento.findUnique({
        where: { id, ativo: true },
        select: { id: true, nome: true, slug: true, configuracoes: true },
    });

    if (!estab) {
        res.status(404).json({ error: 'Estabelecimento não encontrado' });
        return;
    }

    res.json(estab);
}));

/**
 * @route GET /api/cardapio/loja/:slug
 * @desc Resolve o slug da loja pública para os dados do estabelecimento
 * @access Public
 */
router.get('/loja/:slug', asyncHandler(async (req, res) => {
    const { slug } = req.params;
    const estab = await prisma.estabelecimento.findUnique({
        where: { slug, ativo: true },
        // endereço/cidade: rodapé público da loja
        select: { id: true, nome: true, telefone: true, endereco: true, cidade: true, estado: true, configuracoes: true },
    });

    if (!estab) {
        res.status(404).json({ error: 'Loja não encontrada' });
        return;
    }

    res.json(estab);
}));

/**
 * @route GET /api/cardapio/loja/:slug/banners
 * @desc Banners ativos e dentro da vigência para o carrossel da loja pública
 * @access Public
 */
router.get('/loja/:slug/banners', asyncHandler(async (req, res) => {
    const estab = await prisma.estabelecimento.findUnique({
        where: { slug: req.params.slug, ativo: true },
        select: { id: true },
    });
    if (!estab) { res.status(404).json({ error: 'Loja não encontrada' }); return; }
    const banners = await bannerService.listarAtivos(estab.id);
    res.json(banners);
}));

/**
 * @route GET /api/cardapio/loja/:slug/destaques
 * @desc "Mais Pedidos" (ids dos produtos mais vendidos em 90 dias) e selo de
 *       nota média (só com 5+ avaliações) para a vitrine da loja pública
 * @access Public
 */
router.get('/loja/:slug/destaques', asyncHandler(async (req, res) => {
    const estab = await prisma.estabelecimento.findUnique({
        where: { slug: req.params.slug, ativo: true },
        select: { id: true },
    });
    if (!estab) { res.status(404).json({ error: 'Loja não encontrada' }); return; }
    res.json(await lojaDestaquesService.buscar(estab.id));
}));

/**
 * @route GET /api/cardapio/loja/:slug/taxa-entrega
 * @desc Resolve a taxa de entrega para um bairro (área de entrega cadastrada,
 *       ou taxa fixa legada de `configuracoes.taxaEntrega` se o estabelecimento
 *       ainda não configurou áreas)
 * @access Public
 */
router.get('/loja/:slug/taxa-entrega', asyncHandler(async (req, res) => {
    const estab = await prisma.estabelecimento.findUnique({
        where: { slug: req.params.slug, ativo: true },
        select: { id: true },
    });
    const resolvida = await resolverTaxaEntregaPublica(estab?.id ?? null, req.query.bairro);
    if (!resolvida) { res.status(404).json({ error: 'Loja não encontrada' }); return; }
    res.json(resolvida);
}));

/**
 * @route GET /api/cardapio/estabelecimento/:id/taxa-entrega
 * @desc Mesma resolução de taxa acima, por ID do estabelecimento (usado pelo
 *       wizard de delivery, que só tem o UUID, não o slug)
 * @access Public
 */
router.get('/estabelecimento/:id/taxa-entrega', asyncHandler(async (req, res) => {
    const resolvida = await resolverTaxaEntregaPublica(req.params.id, req.query.bairro);
    if (!resolvida) { res.status(404).json({ error: 'Estabelecimento não encontrado' }); return; }
    res.json(resolvida);
}));

/**
 * @route GET /api/cardapio
 * @desc Buscar cardápio completo por estabelecimento (público)
 * @access Public
 */
router.get('/', produtoController.buscarCardapio);

export default router;
