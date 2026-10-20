import { Request, Response } from 'express';
import { AuthRequest } from '../types/express.js';
import prisma from '../config/database.js';
import { asyncHandler } from '../middlewares/error.middleware.js';
import { BadRequestError, NotFoundError } from '../types/errors.js';

/**
 * Retorna todos os planos disponíveis no sistema
 */
export const getPlanos = asyncHandler(async (_req: Request, res: Response) => {
    const planos = await prisma.plano.findMany({
        orderBy: {
            preco: 'asc',
        },
    });

    res.json(planos);
});

/**
 * Retorna o status atual da assinatura do estabelecimento do Gestor Logado
 */
export const statusAssinatura = asyncHandler(async (req: AuthRequest, res: Response) => {
    if (!req.estabelecimentoId) {
        throw new BadRequestError('Estabelecimento não encontrado no token');
    }

    const estabelecimento = await prisma.estabelecimento.findUnique({
        where: { id: req.estabelecimentoId },
        include: {
            assinatura: {
                include: { plano: true }
            }
        }
    });

    if (!estabelecimento) {
        throw new NotFoundError('Estabelecimento não encontrado');
    }

    res.json({
        assinatura: estabelecimento.assinatura || null,
        // Helper util para o frontend
        isTrial: estabelecimento.assinatura?.status === 'trialing',
        isActive: estabelecimento.assinatura?.status === 'active' || estabelecimento.assinatura?.status === 'trialing',
    });
});

/**
 * Inicia o processo de assinatura de um Plano.
 * Stripe foi removido (sem gateway de pagamento no momento); reimplementar
 * quando um novo provedor for escolhido.
 */
export const assinarPlano = asyncHandler(async (_req: AuthRequest, _res: Response) => {
    throw new BadRequestError('Assinatura de planos está temporariamente indisponível (sem gateway de pagamento configurado)');
});
