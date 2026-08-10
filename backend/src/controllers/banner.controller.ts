import { Response } from 'express';
import { AuthRequest } from '../types/express.js';
import { bannerService } from '../services/banner.service.js';
import { asyncHandler } from '../middlewares/error.middleware.js';

/** Listar banners do estabelecimento (admin, todos, ativos ou não) */
export const listarBanners = asyncHandler(async (req: AuthRequest, res: Response) => {
    const banners = await bannerService.listar(req.estabelecimentoId!);
    res.json(banners);
});

/** Criar banner (admin) */
export const criarBanner = asyncHandler(async (req: AuthRequest, res: Response) => {
    const banner = await bannerService.criar(req.estabelecimentoId!, req.body);
    res.status(201).json(banner);
});

/** Atualizar banner (admin) */
export const atualizarBanner = asyncHandler(async (req: AuthRequest, res: Response) => {
    const banner = await bannerService.atualizar(req.params.id, req.estabelecimentoId!, req.body);
    res.json(banner);
});

/** Deletar banner (admin) */
export const deletarBanner = asyncHandler(async (req: AuthRequest, res: Response) => {
    await bannerService.deletar(req.params.id, req.estabelecimentoId!);
    res.status(204).send();
});

/** Reordenar banners (admin) */
export const reordenarBanners = asyncHandler(async (req: AuthRequest, res: Response) => {
    const banners = await bannerService.reordenar(req.estabelecimentoId!, req.body.ids);
    res.json(banners);
});
