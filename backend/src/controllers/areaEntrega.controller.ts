import { Response } from 'express';
import { AuthRequest } from '../types/express.js';
import { areaEntregaService } from '../services/areaEntrega.service.js';
import { asyncHandler } from '../middlewares/error.middleware.js';

/** Listar áreas de entrega do estabelecimento (admin) */
export const listarAreasEntrega = asyncHandler(async (req: AuthRequest, res: Response) => {
    const areas = await areaEntregaService.listar(req.estabelecimentoId!);
    res.json(areas);
});

/** Criar área de entrega (admin) */
export const criarAreaEntrega = asyncHandler(async (req: AuthRequest, res: Response) => {
    const area = await areaEntregaService.criar(req.estabelecimentoId!, req.body);
    res.status(201).json(area);
});

/** Atualizar área de entrega (admin) */
export const atualizarAreaEntrega = asyncHandler(async (req: AuthRequest, res: Response) => {
    const area = await areaEntregaService.atualizar(req.params.id, req.estabelecimentoId!, req.body);
    res.json(area);
});

/** Deletar área de entrega (admin) */
export const deletarAreaEntrega = asyncHandler(async (req: AuthRequest, res: Response) => {
    await areaEntregaService.deletar(req.params.id, req.estabelecimentoId!);
    res.status(204).send();
});
